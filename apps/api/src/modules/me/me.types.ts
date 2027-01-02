import type {
  MemberStatus,
  OrganizationStatus,
  SystemRole,
} from '../../generated/prisma/client.js';
import type { Permission } from '../authorization/permissions.js';
import type { MembershipLookupStatus } from '../membership/membership.types.js';

export interface MeOrganizationDto {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  status: OrganizationStatus;
}

export interface MeMembershipDto {
  id: string;
  organizationId: string;
  systemRole: SystemRole;
  status: MemberStatus;
  joinedAt: string | null;
  organization: MeOrganizationDto;
}

export interface MeEmployeeProfileDto {
  id: string;
  employeeNumber: string;
  fullName: string;
  dateOfBirth: string | null;
  phone: string | null;
  contactEmail: string | null;
  joinedAt: string;
}

export interface MeUserDto {
  id: string;
  authProviderId: string;
  username: string;
  email: string | null;
  fullName: string;
  avatarPath: string | null;
  mustChangePassword: boolean;
}

export interface MeActiveOrganizationDto {
  membershipId: string;
  organizationId: string;
  systemRole: SystemRole;
  organization: MeOrganizationDto;
  employeeProfile: MeEmployeeProfileDto | null;
}

export interface MeDataDto {
  membershipStatus: MembershipLookupStatus;
  user: MeUserDto | null;
  memberships: MeMembershipDto[];
  activeMemberships: MeMembershipDto[];
  activeOrganization: MeActiveOrganizationDto | null;
  permissions: readonly Permission[];
}

export interface MeResponseDto {
  data: MeDataDto;
  meta: {
    requestId: string;
  };
}
