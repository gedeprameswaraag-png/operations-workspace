import {
  createParamDecorator,
  UnauthorizedException,
  type ExecutionContext,
} from '@nestjs/common';
import type { JWTClaims } from '@supabase/server';

import type { AuthenticatedRequest } from '../auth.types.js';

/**
 * Extracts verified Supabase JWT claims attached by `SupabaseAuthGuard`.
 * Optionally selects a single claim key, e.g. `@CurrentUser('sub')`.
 */
export const CurrentUser = createParamDecorator(
  <K extends keyof JWTClaims>(
    data: K | undefined,
    ctx: ExecutionContext,
  ): JWTClaims | JWTClaims[K] => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedRequest>();
    const claims = request.jwtClaims;

    if (!claims) {
      throw new UnauthorizedException({
        code: 'MISSING_CREDENTIALS',
        message: 'Authenticated user claims are not available on the request.',
      });
    }

    return data ? claims[data] : claims;
  },
);
