import type { Prisma } from '../../generated/prisma/client.js';

export type MembershipLookupStatus =
  | 'USER_NOT_FOUND'
  | 'NO_ACTIVE_MEMBERSHIP'
  | 'ACTIVE_MEMBERSHIP_FOUND';

export type MembershipLookupUser = Prisma.UserGetPayload<{
  select: {
    id: true;
    authProviderId: true;
    username: true;
    email: true;
    fullName: true;
    avatarPath: true;
    memberships: {
      select: {
        id: true;
        organizationId: true;
        userId: true;
        systemRole: true;
        status: true;
        joinedAt: true;
        createdAt: true;
        updatedAt: true;
        organization: {
          select: {
            id: true;
            name: true;
            slug: true;
            timezone: true;
            status: true;
          };
        };
      };
    };
  };
}>;

export interface MembershipLookupResult {
  status: MembershipLookupStatus;
  user: MembershipLookupUser | null;
  memberships: MembershipLookupUser['memberships'];
  activeMemberships: MembershipLookupUser['memberships'];
}
