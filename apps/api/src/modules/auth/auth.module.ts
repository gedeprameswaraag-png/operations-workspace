import { Module } from '@nestjs/common';

import { PrismaModule } from '../../database/prisma.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmployeeAuthService } from './employee-auth.service.js';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard.js';
import { SupabaseAuthClientService } from './supabase-auth-client.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [AuthController],
  providers: [
    AuthService,
    SupabaseAuthGuard,
    SupabaseAuthClientService,
    EmployeeAuthService,
  ],
  exports: [
    AuthService,
    SupabaseAuthGuard,
    SupabaseAuthClientService,
    EmployeeAuthService,
  ],
})
export class AuthModule {}
