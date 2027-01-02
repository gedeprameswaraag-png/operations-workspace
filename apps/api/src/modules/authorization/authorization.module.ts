import { Module } from '@nestjs/common';

import { AuthorizationService } from './authorization.service.js';
import { PermissionGuard } from './guards/permission.guard.js';

@Module({
  providers: [AuthorizationService, PermissionGuard],
  exports: [AuthorizationService, PermissionGuard],
})
export class AuthorizationModule {}
