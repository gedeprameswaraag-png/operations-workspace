import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../../../database/prisma.service.js';
import { SupabaseAuthClientService } from '../../auth/supabase-auth-client.service.js';
import type { VerifiedOrganizationContext } from '../../organization-context/organization-context.types.js';
import { EmployeesService } from '../employees.service.js';

describe('EmployeesService', () => {
  const findUserUnique = vi.fn();
  const findProfileUnique = vi.fn();
  const findProfileMany = vi.fn();
  const findProfileFirst = vi.fn();
  const transaction = vi.fn();
  const createAdminUser = vi.fn();
  const deleteAdminUser = vi.fn();

  const orgContext: VerifiedOrganizationContext = {
    userId: 'ceo-user',
    authProviderId: 'ceo-sub',
    username: 'ceo',
    fullName: 'CEO User',
    membershipId: 'mem-ceo',
    organizationId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    systemRole: 'CEO',
    organization: {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      name: 'Org A',
      slug: 'org-a',
      timezone: 'Asia/Jakarta',
      status: 'ACTIVE',
    },
  };

  let service: EmployeesService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new EmployeesService(
      {
        user: { findUnique: findUserUnique },
        employeeProfile: {
          findUnique: findProfileUnique,
          findMany: findProfileMany,
          findFirst: findProfileFirst,
        },
        $transaction: transaction,
      } as unknown as PrismaService,
      {
        createAdminUser,
        deleteAdminUser,
      } as unknown as SupabaseAuthClientService,
    );
  });

  it('provisions employee with mustChangePassword=true and one-time temporaryPassword', async () => {
    findUserUnique.mockResolvedValue(null);
    findProfileUnique.mockResolvedValue(null);
    createAdminUser.mockResolvedValue({
      id: 'auth-new-1',
      email: 'budi@example.com',
    });
    transaction.mockResolvedValue({
      user: {
        id: 'user-new-1',
        authProviderId: 'auth-new-1',
        username: 'budi',
        fullName: 'Budi Santoso',
        mustChangePassword: true,
      },
      membership: {
        id: 'mem-new-1',
        organizationId: orgContext.organizationId,
        systemRole: 'MEMBER',
        status: 'ACTIVE',
        joinedAt: new Date('2027-01-02T00:00:00.000Z'),
      },
      profile: {
        id: 'prof-new-1',
        employeeNumber: 'EMP-100',
        fullName: 'Budi Santoso',
        dateOfBirth: null,
        phone: null,
        contactEmail: null,
        joinedAt: new Date('2027-01-02T00:00:00.000Z'),
      },
    });

    const result = await service.createEmployee(orgContext, {
      username: 'Budi',
      employeeNumber: 'EMP-100',
      fullName: 'Budi Santoso',
      authEmail: 'Budi@Example.com',
      joinedAt: '2027-01-02',
    });

    expect(createAdminUser).toHaveBeenCalledTimes(1);
    expect(result.employee.username).toBe('budi');
    expect(result.employee.mustChangePassword).toBe(true);
    expect(result.temporaryPassword).toMatch(/^Tmp!/);
  });

  it('compensates by deleting Supabase Auth user when DB transaction fails', async () => {
    findUserUnique.mockResolvedValue(null);
    findProfileUnique.mockResolvedValue(null);
    createAdminUser.mockResolvedValue({
      id: 'auth-orphan-1',
      email: 'budi@example.com',
    });
    transaction.mockRejectedValue(new Error('DB write failed'));
    deleteAdminUser.mockResolvedValue(undefined);

    await expect(
      service.createEmployee(orgContext, {
        username: 'budi',
        employeeNumber: 'EMP-100',
        fullName: 'Budi Santoso',
        authEmail: 'budi@example.com',
        joinedAt: '2027-01-02',
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'EMPLOYEE_PROVISIONING_FAILED',
      },
    });

    expect(deleteAdminUser).toHaveBeenCalledWith('auth-orphan-1');
  });

  it('rejects duplicate username without calling Supabase Admin API', async () => {
    findUserUnique.mockResolvedValue({ id: 'existing-user' });
    findProfileUnique.mockResolvedValue(null);

    await expect(
      service.createEmployee(orgContext, {
        username: 'budi',
        employeeNumber: 'EMP-100',
        fullName: 'Budi Santoso',
        authEmail: 'budi@example.com',
        joinedAt: '2027-01-02',
      }),
    ).rejects.toMatchObject({
      response: {
        code: 'USERNAME_ALREADY_EXISTS',
      },
    });

    expect(createAdminUser).not.toHaveBeenCalled();
  });

  it('scopes getEmployeeById to active organizationId', async () => {
    findProfileFirst.mockResolvedValue(null);

    await expect(
      service.getEmployeeById(orgContext, 'other-tenant-employee-id'),
    ).rejects.toMatchObject({
      response: {
        code: 'EMPLOYEE_NOT_FOUND',
      },
    });

    expect(findProfileFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'other-tenant-employee-id',
          organizationId: orgContext.organizationId,
        },
      }),
    );
  });
});
