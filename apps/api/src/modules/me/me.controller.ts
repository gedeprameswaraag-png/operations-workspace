import { randomUUID } from 'node:crypto';

import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import type { JWTClaims } from '@supabase/server';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard.js';
import { ORGANIZATION_ID_HEADER } from '../organization-context/organization-context.service.js';
import { MeService } from './me.service.js';
import type { MeResponseDto } from './me.types.js';

@Controller({
  path: 'me',
  version: '1',
})
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get()
  @UseGuards(SupabaseAuthGuard)
  async getMe(
    @CurrentUser() claims: JWTClaims,
    @Req() request: Request,
  ): Promise<MeResponseDto> {
    const headerRequestId = request.headers['x-request-id'];
    const requestId =
      typeof headerRequestId === 'string' && headerRequestId.trim().length > 0
        ? headerRequestId.trim()
        : `req_${randomUUID()}`;

    const rawOrganizationId = request.headers[ORGANIZATION_ID_HEADER];
    const data = await this.meService.getCurrentUserProfile(
      claims.sub,
      rawOrganizationId,
    );

    return {
      data,
      meta: {
        requestId,
      },
    };
  }
}
