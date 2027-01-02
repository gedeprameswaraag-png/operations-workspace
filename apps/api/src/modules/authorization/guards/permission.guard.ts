import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { OrganizationContextRequest } from '../../organization-context/organization-context.types.js';
import { AuthorizationService } from '../authorization.service.js';
import { REQUIRED_PERMISSIONS_KEY } from '../decorators/require-permissions.decorator.js';
import type { Permission } from '../permissions.js';

/**
 * Deny-by-default permission guard.
 *
 * Requires:
 * 1. `OrganizationContextGuard` to have attached a verified organization context.
 * 2. `@RequirePermissions(...)` metadata on the handler or controller.
 */
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authorizationService: AuthorizationService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredPermissions = this.reflector.getAllAndOverride<
      Permission[] | undefined
    >(REQUIRED_PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);

    if (!requiredPermissions || requiredPermissions.length === 0) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: 'Endpoint has no explicit permission declaration (deny by default).',
      });
    }

    const request = context
      .switchToHttp()
      .getRequest<OrganizationContextRequest>();

    if (!request.organizationContext) {
      throw new ForbiddenException({
        code: 'ORGANIZATION_CONTEXT_REQUIRED',
        message: 'Verified organization context is required for authorization.',
      });
    }

    this.authorizationService.assertPermissions(
      request.organizationContext,
      requiredPermissions,
    );

    return true;
  }
}
