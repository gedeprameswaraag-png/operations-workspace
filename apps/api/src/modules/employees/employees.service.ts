import { randomBytes } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';
import { SupabaseAuthClientService } from '../auth/supabase-auth-client.service.js';
import type { VerifiedOrganizationContext } from '../organization-context/organization-context.types.js';
import type { CreateEmployeeDto } from './dto/create-employee.dto.js';

/**
 * Generates a cryptographically random temporary password that is never logged
 * or persisted in application tables.
 */
function generateTemporaryPassword(): string {
  return `Tmp!${randomBytes(12).toString('base64url')}`;
}

@Injectable()
export class EmployeesService {
  private readonly logger = new Logger(EmployeesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAuth: SupabaseAuthClientService,
  ) {}

  async createEmployee(
    orgContext: VerifiedOrganizationContext,
    dto: CreateEmployeeDto,
  ) {
    const username = dto.username.trim().toLowerCase();
    const authEmail = dto.authEmail.trim().toLowerCase();
    const employeeNumber = dto.employeeNumber.trim();
    const fullName = dto.fullName.trim();

    if (!employeeNumber) {
      throw new BadRequestException({
        code: 'INVALID_EMPLOYEE_NUMBER',
        message: 'employeeNumber must not be blank.',
      });
    }

    const [existingUser, existingEmployeeNumber] = await Promise.all([
      this.prisma.user.findUnique({
        where: { username },
        select: { id: true },
      }),
      this.prisma.employeeProfile.findUnique({
        where: {
          organizationId_employeeNumber: {
            organizationId: orgContext.organizationId,
            employeeNumber,
          },
        },
        select: { id: true },
      }),
    ]);

    if (existingUser) {
      throw new ConflictException({
        code: 'USERNAME_ALREADY_EXISTS',
        message: 'Username is already in use.',
      });
    }

    if (existingEmployeeNumber) {
      throw new ConflictException({
        code: 'EMPLOYEE_NUMBER_ALREADY_EXISTS',
        message: 'Employee number already exists in this organization.',
      });
    }

    if (dto.positionId) {
      const position = await this.prisma.position.findFirst({
        where: {
          id: dto.positionId,
          organizationId: orgContext.organizationId,
          status: 'ACTIVE',
        },
        select: { id: true },
      });

      if (!position) {
        throw new BadRequestException({
          code: 'INVALID_POSITION',
          message: 'Active position was not found in this organization.',
        });
      }
    }

    const temporaryPassword = generateTemporaryPassword();

    // Step 1: Create Supabase Auth identity outside DB transaction.
    const authUser = await this.supabaseAuth.createAdminUser({
      email: authEmail,
      password: temporaryPassword,
      emailConfirm: true,
    });

    // Step 2: Persist application records atomically in PostgreSQL.
    // Compensate by deleting the Supabase Auth identity if the DB transaction fails.
    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            authProviderId: authUser.id,
            username,
            email: authEmail,
            fullName,
            mustChangePassword: true,
          },
          select: {
            id: true,
            authProviderId: true,
            username: true,
            fullName: true,
            mustChangePassword: true,
          },
        });

        const membership = await tx.organizationMember.create({
          data: {
            organizationId: orgContext.organizationId,
            userId: user.id,
            systemRole: 'MEMBER',
            status: 'ACTIVE',
            joinedAt: new Date(dto.joinedAt),
          },
          select: {
            id: true,
            organizationId: true,
            systemRole: true,
            status: true,
            joinedAt: true,
          },
        });

        const profile = await tx.employeeProfile.create({
          data: {
            organizationId: orgContext.organizationId,
            memberId: membership.id,
            employeeNumber,
            fullName,
            dateOfBirth: dto.dateOfBirth ? new Date(dto.dateOfBirth) : null,
            phone: dto.phone?.trim() ?? null,
            contactEmail: dto.contactEmail?.trim().toLowerCase() ?? null,
            joinedAt: new Date(dto.joinedAt),
          },
          select: {
            id: true,
            employeeNumber: true,
            fullName: true,
            dateOfBirth: true,
            phone: true,
            contactEmail: true,
            joinedAt: true,
          },
        });

        if (dto.positionId) {
          await tx.positionAssignment.create({
            data: {
              organizationId: orgContext.organizationId,
              memberId: membership.id,
              positionId: dto.positionId,
              startAt: new Date(dto.joinedAt),
              status: 'ACTIVE',
            },
            select: { id: true },
          });
        }

        return { user, membership, profile };
      });

      return {
        employee: {
          id: created.profile.id,
          memberId: created.membership.id,
          organizationId: created.membership.organizationId,
          userId: created.user.id,
          username: created.user.username,
          fullName: created.profile.fullName,
          employeeNumber: created.profile.employeeNumber,
          systemRole: created.membership.systemRole,
          status: created.membership.status,
          mustChangePassword: created.user.mustChangePassword,
          joinedAt: created.profile.joinedAt.toISOString().slice(0, 10),
        },
        // One-time delivery only. Never stored in PostgreSQL or written to logs.
        temporaryPassword,
      };
    } catch (error) {
      this.logger.warn(
        `DB transaction failed during employee provisioning; compensating Supabase user ${authUser.id}.`,
      );
      try {
        await this.supabaseAuth.deleteAdminUser(authUser.id);
      } catch {
        this.logger.error(
          `Compensation failed for Supabase user ${authUser.id}; manual reconciliation required.`,
        );
      }

      if (error instanceof ConflictException || error instanceof BadRequestException) {
        throw error;
      }

      throw new InternalServerErrorException({
        code: 'EMPLOYEE_PROVISIONING_FAILED',
        message: 'Failed to provision employee account.',
      });
    }
  }

  async listEmployees(orgContext: VerifiedOrganizationContext) {
    const profiles = await this.prisma.employeeProfile.findMany({
      where: {
        organizationId: orgContext.organizationId,
      },
      orderBy: [{ fullName: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        organizationId: true,
        memberId: true,
        employeeNumber: true,
        fullName: true,
        dateOfBirth: true,
        phone: true,
        contactEmail: true,
        joinedAt: true,
        member: {
          select: {
            systemRole: true,
            status: true,
            user: {
              select: {
                id: true,
                username: true,
                mustChangePassword: true,
              },
            },
          },
        },
      },
    });

    return profiles.map((p) => ({
      id: p.id,
      organizationId: p.organizationId,
      memberId: p.memberId,
      userId: p.member.user.id,
      username: p.member.user.username,
      employeeNumber: p.employeeNumber,
      fullName: p.fullName,
      dateOfBirth: p.dateOfBirth ? p.dateOfBirth.toISOString().slice(0, 10) : null,
      phone: p.phone,
      contactEmail: p.contactEmail,
      joinedAt: p.joinedAt.toISOString().slice(0, 10),
      systemRole: p.member.systemRole,
      status: p.member.status,
      mustChangePassword: p.member.user.mustChangePassword,
    }));
  }

  async getEmployeeById(
    orgContext: VerifiedOrganizationContext,
    employeeId: string,
  ) {
    const profile = await this.prisma.employeeProfile.findFirst({
      where: {
        id: employeeId,
        organizationId: orgContext.organizationId,
      },
      select: {
        id: true,
        organizationId: true,
        memberId: true,
        employeeNumber: true,
        fullName: true,
        dateOfBirth: true,
        phone: true,
        contactEmail: true,
        joinedAt: true,
        member: {
          select: {
            systemRole: true,
            status: true,
            user: {
              select: {
                id: true,
                username: true,
                mustChangePassword: true,
              },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException({
        code: 'EMPLOYEE_NOT_FOUND',
        message: 'Employee profile was not found in this organization.',
      });
    }

    return {
      id: profile.id,
      organizationId: profile.organizationId,
      memberId: profile.memberId,
      userId: profile.member.user.id,
      username: profile.member.user.username,
      employeeNumber: profile.employeeNumber,
      fullName: profile.fullName,
      dateOfBirth: profile.dateOfBirth
        ? profile.dateOfBirth.toISOString().slice(0, 10)
        : null,
      phone: profile.phone,
      contactEmail: profile.contactEmail,
      joinedAt: profile.joinedAt.toISOString().slice(0, 10),
      systemRole: profile.member.systemRole,
      status: profile.member.status,
      mustChangePassword: profile.member.user.mustChangePassword,
    };
  }
}
