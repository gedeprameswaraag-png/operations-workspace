import { randomUUID } from 'node:crypto';

import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { JWTClaims } from '@supabase/server';
import type { Request } from 'express';

import { AuthService } from './auth.service.js';
import type { AuthMeResponse } from './auth.types.js';
import { CurrentUser } from './decorators/current-user.decorator.js';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard.js';

@Controller({
  path: 'auth',
  version: '1',
})
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Get('me')
  @UseGuards(SupabaseAuthGuard)
  getMe(
    @CurrentUser() claims: JWTClaims,
    @Req() request: Request,
  ): AuthMeResponse {
    const headerRequestId = request.headers['x-request-id'];
    const requestId =
      typeof headerRequestId === 'string' && headerRequestId.trim().length > 0
        ? headerRequestId.trim()
        : `req_${randomUUID()}`;

    return {
      data: this.authService.getCurrentIdentity(claims),
      meta: {
        requestId,
      },
    };
  }
}
