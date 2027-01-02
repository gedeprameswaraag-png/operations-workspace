import type { SystemRole } from '../../generated/prisma/client.js';
import type { AuthenticatedRequest } from '../auth/auth.types.js';
import type { MembershipLookupUser } from '../membership/membership.types.js';

export type MembershipOrganizationSummary =
  MembershipLookupUser['memberships'][number]['organization'];

export interface VerifiedOrganizationContext {
  userId: string;
  authProviderId: string;
  username: string;
  fullName: string;
  membershipId: string;
  organizationId: string;
  systemRole: SystemRole;
  organization: MembershipOrganizationSummary;
}

export interface OrganizationContextRequest extends AuthenticatedRequest {
  organizationContext?: VerifiedOrganizationContext;
}
