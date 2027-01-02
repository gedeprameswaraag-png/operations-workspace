import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';
import { AuthorizationService } from '../authorization/authorization.service.js';
import { MembershipService } from '../membership/membership.service.js';
import type { MembershipLookupUser } from '../membership/membership.types.js';
import { OrganizationContextService } from '../organization-context/organization-context.service.js';
import type {
  MeActiveOrganizationDto,
  MeDataDto,
  MeMembershipDto,
} from './me.types.js';

@Injectable()
export class MeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly membershipService: MembershipService,
    private readonly organizationContextService: OrganizationContextService,
    private readonly authorizationService: AuthorizationService,
  ) {}

  private mapMembership(
    membership: MembershipLookupUser['memberships'][number],
  ): MeMembershipDto {
    return {
      id: membership.id,
      organizationId: membership.organizationId,
      systemRole: membership.systemRole,
      status: membership.status,
      joinedAt: membership.joinedAt ? membership.joinedAt.toISOString() : null,
      organization: {
        id: membership.organization.id,
        name: membership.organization.name,
        slug: membership.organization.slug,
        timezone: membership.organization.timezone,
        status: membership.organization.status,
      },
    };
  }

  async getCurrentUserProfile(
    authProviderId: string,
    rawOrganizationId: string | string[] | undefined,
  ): Promise<MeDataDto> {
    const lookup = await this.membershipService.findByAuthProviderId(
      authProviderId,
    );

    if (lookup.status === 'USER_NOT_FOUND' || !lookup.user) {
      return {
        membershipStatus: 'USER_NOT_FOUND',
        user: null,
        memberships: [],
        activeMemberships: [],
        activeOrganization: null,
        permissions: [],
      };
    }

    const userSecurityState = await this.prisma.user.findUnique({
      where: { id: lookup.user.id },
      select: { mustChangePassword: true },
    });

    const memberships = lookup.memberships.map((m) => this.mapMembership(m));
    const activeMemberships = lookup.activeMemberships.map((m) =>
      this.mapMembership(m),
    );

    let activeOrganization: MeActiveOrganizationDto | null = null;
    let permissions: MeDataDto['permissions'] = [];

    if (rawOrganizationId !== undefined) {
      const ctx = await this.organizationContextService.resolveContext(
        authProviderId,
        rawOrganizationId,
      );

      const employeeProfile = await this.prisma.employeeProfile.findUnique({
        where: {
          memberId_organizationId: {
            memberId: ctx.membershipId,
            organizationId: ctx.organizationId,
          },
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

      activeOrganization = {
        membershipId: ctx.membershipId,
        organizationId: ctx.organizationId,
        systemRole: ctx.systemRole,
        organization: {
          id: ctx.organization.id,
          name: ctx.organization.name,
          slug: ctx.organization.slug,
          timezone: ctx.organization.timezone,
          status: ctx.organization.status,
        },
        employeeProfile: employeeProfile
          ? {
              id: employeeProfile.id,
              employeeNumber: employeeProfile.employeeNumber,
              fullName: employeeProfile.fullName,
              dateOfBirth: employeeProfile.dateOfBirth
                ? employeeProfile.dateOfBirth.toISOString().slice(0, 10)
                : null,
              phone: employeeProfile.phone,
              contactEmail: employeeProfile.contactEmail,
              joinedAt: employeeProfile.joinedAt.toISOString().slice(0, 10),
            }
          : null,
      };

      permissions = this.authorizationService.getPermissionsForRole(
        ctx.systemRole,
      );
    }

    return {
      membershipStatus: lookup.status,
      user: {
        id: lookup.user.id,
        authProviderId: lookup.user.authProviderId,
        username: lookup.user.username,
        email: lookup.user.email,
        fullName: lookup.user.fullName,
        avatarPath: lookup.user.avatarPath,
        mustChangePassword: userSecurityState?.mustChangePassword ?? false,
      },
      memberships,
      activeMemberships,
      activeOrganization,
      permissions,
    };
  }
}
