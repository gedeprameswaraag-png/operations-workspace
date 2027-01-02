import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../../../database/prisma.service.js';
import { MembershipService } from '../membership.service.js';

describe('MembershipService', () => {
  const findUnique = vi.fn();

  let service: MembershipService;

  const createUser = (
    memberships: Array<{
      id: string;
      organizationId: string;
      userId: string;
      systemRole: 'CEO' | 'ADMIN' | 'MEMBER';
      status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'LEFT';
      joinedAt: Date | null;
      createdAt: Date;
      updatedAt: Date;
      organization: {
        id: string;
        name: string;
        slug: string;
        timezone: string;
        status:
          | 'DRAFT'
          | 'PENDING_APPROVAL'
          | 'ACTIVE'
          | 'SUSPENDED'
          | 'ARCHIVED';
      };
    }> = [],
  ) => ({
    id: 'user-1',
    authProviderId: 'supabase-user-1',
    username: 'andre',
    email: 'andre@example.com',
    fullName: 'Andre',
    avatarPath: null,
    memberships,
  });

  const createMembership = (
    id: string,
    memberStatus: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'LEFT',
    organizationStatus:
      | 'DRAFT'
      | 'PENDING_APPROVAL'
      | 'ACTIVE'
      | 'SUSPENDED'
      | 'ARCHIVED' = 'ACTIVE',
  ) => {
    const now = new Date('2027-01-02T00:00:00.000Z');

    return {
      id,
      organizationId: `org-${id}`,
      userId: 'user-1',
      systemRole: 'MEMBER' as const,
      status: memberStatus,
      joinedAt: memberStatus === 'ACTIVE' ? now : null,
      createdAt: now,
      updatedAt: now,
      organization: {
        id: `org-${id}`,
        name: `Organization ${id}`,
        slug: `organization-${id}`,
        timezone: 'Asia/Jakarta',
        status: organizationStatus,
      },
    };
  };

  beforeEach(() => {
    vi.clearAllMocks();

    service = new MembershipService({
      user: {
        findUnique,
      },
    } as unknown as PrismaService);
  });

  it('returns USER_NOT_FOUND when application user does not exist', async () => {
    findUnique.mockResolvedValue(null);

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('USER_NOT_FOUND');
    expect(result.user).toBeNull();
    expect(result.memberships).toEqual([]);
    expect(result.activeMemberships).toEqual([]);
  });

  it('returns NO_ACTIVE_MEMBERSHIP when user has no memberships', async () => {
    findUnique.mockResolvedValue(createUser());

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('NO_ACTIVE_MEMBERSHIP');
    expect(result.user).not.toBeNull();
    expect(result.memberships).toEqual([]);
    expect(result.activeMemberships).toEqual([]);
  });

  it('returns NO_ACTIVE_MEMBERSHIP for invited, suspended, and left memberships', async () => {
    findUnique.mockResolvedValue(
      createUser([
        createMembership('1', 'INVITED'),
        createMembership('2', 'SUSPENDED'),
        createMembership('3', 'LEFT'),
      ]),
    );

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('NO_ACTIVE_MEMBERSHIP');
    expect(result.memberships).toHaveLength(3);
    expect(result.activeMemberships).toEqual([]);
  });

  it('does not accept active membership when organization is inactive', async () => {
    findUnique.mockResolvedValue(
      createUser([
        createMembership('1', 'ACTIVE', 'SUSPENDED'),
        createMembership('2', 'ACTIVE', 'DRAFT'),
        createMembership('3', 'ACTIVE', 'ARCHIVED'),
        createMembership('4', 'ACTIVE', 'PENDING_APPROVAL'),
      ]),
    );

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('NO_ACTIVE_MEMBERSHIP');
    expect(result.memberships).toHaveLength(4);
    expect(result.activeMemberships).toEqual([]);
  });

  it('accepts active membership when organization is active', async () => {
    findUnique.mockResolvedValue(
      createUser([
        createMembership('1', 'ACTIVE', 'ACTIVE'),
      ]),
    );

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('ACTIVE_MEMBERSHIP_FOUND');
    expect(result.activeMemberships).toHaveLength(1);
    expect(result.activeMemberships[0]?.id).toBe('1');
  });

  it('preserves all memberships while separating active memberships', async () => {
    findUnique.mockResolvedValue(
      createUser([
        createMembership('1', 'INVITED'),
        createMembership('2', 'ACTIVE', 'ACTIVE'),
        createMembership('3', 'SUSPENDED'),
        createMembership('4', 'ACTIVE', 'SUSPENDED'),
      ]),
    );

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('ACTIVE_MEMBERSHIP_FOUND');
    expect(result.memberships).toHaveLength(4);
    expect(result.activeMemberships).toHaveLength(1);
    expect(result.activeMemberships[0]?.id).toBe('2');
  });

  it('preserves multiple active memberships without selecting one', async () => {
    findUnique.mockResolvedValue(
      createUser([
        createMembership('1', 'ACTIVE', 'ACTIVE'),
        createMembership('2', 'ACTIVE', 'ACTIVE'),
      ]),
    );

    const result = await service.findByAuthProviderId(
      'supabase-user-1',
    );

    expect(result.status).toBe('ACTIVE_MEMBERSHIP_FOUND');
    expect(result.activeMemberships).toHaveLength(2);
  });

  it('queries by authProviderId and selects only required fields', async () => {
    findUnique.mockResolvedValue(createUser());

    await service.findByAuthProviderId('supabase-user-1');

    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          authProviderId: 'supabase-user-1',
        },
        select: expect.objectContaining({
          id: true,
          authProviderId: true,
          memberships: expect.any(Object),
        }),
      }),
    );
  });

  it('rejects an empty authProviderId', async () => {
    await expect(
      service.findByAuthProviderId('   '),
    ).rejects.toThrow('authProviderId must not be empty.');

    expect(findUnique).not.toHaveBeenCalled();
  });
});
