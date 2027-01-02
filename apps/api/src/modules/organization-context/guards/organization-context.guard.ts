import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';

import {
  ORGANIZATION_ID_HEADER,
  OrganizationContextService,
} from '../organization-context.service.js';
import type { OrganizationContextRequest } from '../organization-context.types.js';

/**
 * Validates `X-Organization-Id` against the authenticated user's ACTIVE
 * membership in an ACTIVE organization stored in PostgreSQL.
 *
 * Must run after `SupabaseAuthGuard`.
 */
@Injectable()
export class OrganizationContextGuard implements CanActivate {
  constructor(
    private readonly organizationContextService: OrganizationContextService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context
      .switchToHttp()
      .getRequest<OrganizationContextRequest>();

    const claims = request.jwtClaims;
    if (!claims?.sub) {
      throw new UnauthorizedException({
        code: 'MISSING_CREDENTIALS',
        message: 'Authenticated user claims are required before resolving organization context.',
      });
    }

    const rawOrganizationId = request.headers[ORGANIZATION_ID_HEADER];
    request.organizationContext =
      await this.organizationContextService.resolveContext(
        claims.sub,
        rawOrganizationId,
      );

    return true;
  }
}
