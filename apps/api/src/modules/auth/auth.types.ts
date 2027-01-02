import type { JWTClaims } from '@supabase/server';
import type { Request } from 'express';

export interface AuthenticatedRequest extends Request {
  jwtClaims: JWTClaims;
}

export interface AuthMeData {
  authProviderId: string;
  email: string | null;
  role: string | null;
  sessionId: string | null;
  aal: string | null;
  issuer: string | null;
  audience: string | string[] | null;
  expiresAt: string | null;
  /**
   * Always false until PostgreSQL/Prisma membership lookup (Tahap B) is wired.
   * A verified JWT alone never grants organization access.
   */
  membershipVerified: false;
}

export interface AuthMeResponse {
  data: AuthMeData;
  meta: {
    requestId: string;
  };
}
