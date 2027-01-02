import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';
import { MembershipService } from './membership.service.js';

@Module({
  imports: [PrismaModule],
  providers: [MembershipService],
  exports: [MembershipService],
})
export class MembershipModule {}
