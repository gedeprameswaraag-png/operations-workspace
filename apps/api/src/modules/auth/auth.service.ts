import { Injectable } from '@nestjs/common';
import type { JWTClaims } from '@supabase/server';

import type { AuthMeData } from './auth.types.js';

@Injectable()
export class AuthService {
  /**
   * Builds the authenticated identity payload solely from verified JWT claims.
   * Membership status, organization scope, and system role MUST be resolved
   * separately from PostgreSQL/Prisma before granting tenant access.
   */
  getCurrentIdentity(claims: JWTClaims): AuthMeData {
    const email =
      typeof claims.email === 'string' ? claims.email : null;
    const role =
      typeof claims.role === 'string' ? claims.role : null;
    const sessionId =
      typeof claims.session_id === 'string' ? claims.session_id : null;
    const aal = typeof claims.aal === 'string' ? claims.aal : null;
    const issuer = typeof claims.iss === 'string' ? claims.iss : null;
    const audience =
      typeof claims.aud === 'string' || Array.isArray(claims.aud)
        ? claims.aud
        : null;
    const expiresAt =
      typeof claims.exp === 'number'
        ? new Date(claims.exp * 1000).toISOString()
        : null;

    return {
      authProviderId: claims.sub,
      email,
      role,
      sessionId,
      aal,
      issuer,
      audience,
      expiresAt,
      membershipVerified: false,
    };
  }
}
