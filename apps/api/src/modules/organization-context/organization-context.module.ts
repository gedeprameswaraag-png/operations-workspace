import { Module } from '@nestjs/common';

import { MembershipModule } from '../membership/membership.module.js';
import { OrganizationContextGuard } from './guards/organization-context.guard.js';
import { OrganizationContextService } from './organization-context.service.js';

@Module({
  imports: [MembershipModule],
  providers: [OrganizationContextService, OrganizationContextGuard],
  exports: [OrganizationContextService, OrganizationContextGuard],
})
export class OrganizationContextModule {}
