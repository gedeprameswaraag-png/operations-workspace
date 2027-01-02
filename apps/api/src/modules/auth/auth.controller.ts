import { randomUUID } from 'node:crypto';

import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { JWTClaims } from '@supabase/server';
import type { Request } from 'express';

import { AuthService } from './auth.service.js';
import type { AuthMeResponse } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { ChangePasswordDto, EmployeeLoginDto } from './dto/auth.dto.js';
import { EmployeeAuthService } from './employee-auth.service.js';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard.js';

@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly employeeAuthService: EmployeeAuthService,
  ) {}

  private resolveRequestId(request: Request): string {
    const headerRequestId = request.headers['x-request-id'];
    return typeof headerRequestId === 'string' &&
      headerRequestId.trim().length > 0
      ? headerRequestId.trim()
      : `req_${randomUUID()}`;
  }

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  getMe(
    @CurrentUser() claims: JWTClaims,
    @Req() request: Request,
  ): AuthMeResponse {
    return {
      data: this.authService.getCurrentIdentity(claims),
      meta: {
        requestId: this.resolveRequestId(request),
      },
    };
  }

  @Post('employee/login')
  async employeeLogin(
    @Body() dto: EmployeeLoginDto,
    @Req() request: Request,
  ) {
    const data = await this.employeeAuthService.loginWithUsername(
      dto.username,
      dto.password,
    );

    return {
      data,
      meta: {
        requestId: this.resolveRequestId(request),
      },
    };
  }

  @Post('employee/change-password')
  @UseGuards(SupabaseAuthGuard)
  async changePassword(
    @CurrentUser() claims: JWTClaims,
    @Body() dto: ChangePasswordDto,
    @Req() request: Request,
  ) {
    const data = await this.employeeAuthService.changePassword(
      claims.sub,
      dto.newPassword,
    );

    return {
      data,
      meta: {
        requestId: this.resolveRequestId(request),
      },
    };
  }

  @Post('logout')
  @UseGuards(SupabaseAuthGuard)
  async logout(@Req() request: Request) {
    const data = await this.employeeAuthService.logout(
      request.headers.authorization,
    );

    return {
      data,
      meta: {
        requestId: this.resolveRequestId(request),
      },
    };
  }
}
