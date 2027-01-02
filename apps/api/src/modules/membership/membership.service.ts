import { Injectable } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';
import type {
  MembershipLookupResult,
  MembershipLookupUser,
} from './membership.types.js';

@Injectable()
export class MembershipService {
  constructor(private readonly prisma: PrismaService) {}

  async findByAuthProviderId(
    authProviderId: string,
  ): Promise<MembershipLookupResult> {
    const normalizedAuthProviderId = authProviderId.trim();

    if (!normalizedAuthProviderId) {
      throw new Error('authProviderId must not be empty.');
    }

    const user = await this.prisma.user.findUnique({
      where: {
        authProviderId: normalizedAuthProviderId,
      },
      select: {
        id: true,
        authProviderId: true,
        username: true,
        email: true,
        fullName: true,
        avatarPath: true,
        memberships: {
          orderBy: [
            { createdAt: 'asc' },
            { id: 'asc' },
          ],
          select: {
            id: true,
            organizationId: true,
            userId: true,
            systemRole: true,
            status: true,
            joinedAt: true,
            createdAt: true,
            updatedAt: true,
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                timezone: true,
                status: true,
              },
            },
          },
        },
      },
    });

    if (!user) {
      return {
        status: 'USER_NOT_FOUND',
        user: null,
        memberships: [],
        activeMemberships: [],
      };
    }

    const typedUser = user as MembershipLookupUser;

    const activeMemberships = typedUser.memberships.filter(
      (membership) =>
        membership.status === 'ACTIVE' &&
        membership.organization.status === 'ACTIVE',
    );

    return {
      status:
        activeMemberships.length > 0
          ? 'ACTIVE_MEMBERSHIP_FOUND'
          : 'NO_ACTIVE_MEMBERSHIP',
      user: typedUser,
      memberships: typedUser.memberships,
      activeMemberships,
    };
  }
}
