import { ForbiddenException, Injectable } from '@nestjs/common';

import type { SystemRole } from '../../generated/prisma/client.js';
import type { VerifiedOrganizationContext } from '../organization-context/organization-context.types.js';
import { ROLE_PERMISSIONS, type Permission } from './permissions.js';

@Injectable()
export class AuthorizationService {
  getPermissionsForRole(role: SystemRole): readonly Permission[] {
    return ROLE_PERMISSIONS[role] ?? [];
  }

  hasPermissions(
    role: SystemRole,
    requiredPermissions: readonly Permission[],
  ): boolean {
    if (requiredPermissions.length === 0) {
      return false;
    }

    const granted = new Set(this.getPermissionsForRole(role));
    return requiredPermissions.every((permission) => granted.has(permission));
  }

  assertPermissions(
    context: VerifiedOrganizationContext,
    requiredPermissions: readonly Permission[],
  ): void {
    if (!this.hasPermissions(context.systemRole, requiredPermissions)) {
      throw new ForbiddenException({
        code: 'PERMISSION_DENIED',
        message: 'You do not have permission to perform this action.',
      });
    }
  }
}
