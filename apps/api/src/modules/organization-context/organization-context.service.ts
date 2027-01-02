import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

import { MembershipService } from '../membership/membership.service.js';
import type { VerifiedOrganizationContext } from './organization-context.types.js';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const ORGANIZATION_ID_HEADER = 'x-organization-id';

@Injectable()
export class OrganizationContextService {
  constructor(private readonly membershipService: MembershipService) {}

  parseOrganizationIdHeader(
    rawHeader: string | string[] | undefined,
  ): string {
    if (typeof rawHeader !== 'string') {
      throw new BadRequestException({
        code: 'MISSING_ORGANIZATION_ID',
        message: 'Header X-Organization-Id is required.',
      });
    }

    const organizationId = rawHeader.trim();
    if (!UUID_REGEX.test(organizationId)) {
      throw new BadRequestException({
        code: 'INVALID_ORGANIZATION_ID',
        message: 'Header X-Organization-Id must be a valid UUID.',
      });
    }

    return organizationId;
  }

  /**
   * Resolves and strictly validates the caller's active membership for the
   * requested organization. Never auto-selects an organization.
   */
  async resolveContext(
    authProviderId: string,
    rawOrganizationId: string | string[] | undefined,
  ): Promise<VerifiedOrganizationContext> {
    const organizationId = this.parseOrganizationIdHeader(rawOrganizationId);
    const lookup = await this.membershipService.findByAuthProviderId(
      authProviderId,
    );

    if (lookup.status === 'USER_NOT_FOUND' || !lookup.user) {
      throw new ForbiddenException({
        code: 'USER_NOT_FOUND',
        message: 'Application user account was not found.',
      });
    }

    const membership = lookup.memberships.find(
      (item) => item.organizationId === organizationId,
    );

    if (!membership) {
      throw new ForbiddenException({
        code: 'ORGANIZATION_ACCESS_DENIED',
        message: 'User does not belong to the requested organization.',
      });
    }

    if (membership.status !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'MEMBERSHIP_INACTIVE',
        message: 'Organization membership is not active.',
      });
    }

    if (membership.organization.status !== 'ACTIVE') {
      throw new ForbiddenException({
        code: 'ORGANIZATION_INACTIVE',
        message: 'The requested organization is not active.',
      });
    }

    return {
      userId: lookup.user.id,
      authProviderId: lookup.user.authProviderId,
      username: lookup.user.username,
      fullName: lookup.user.fullName,
      membershipId: membership.id,
      organizationId: membership.organizationId,
      systemRole: membership.systemRole,
      organization: membership.organization,
    };
  }
}
