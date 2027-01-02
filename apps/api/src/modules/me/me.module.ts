import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthorizationModule } from '../authorization/authorization.module.js';
import { MembershipModule } from '../membership/membership.module.js';
import { OrganizationContextModule } from '../organization-context/organization-context.module.js';
import { MeController } from './me.controller.js';
import { MeService } from './me.service.js';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    MembershipModule,
    OrganizationContextModule,
    AuthorizationModule,
  ],
  controllers: [MeController],
  providers: [MeService],
})
export class MeModule {}
