import {
  Injectable,
  InternalServerErrorException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { fromSupabaseUrl } from '@supabase/server';
import {
  withRequiredClaims,
  type WithRequiredClaimsConfig,
} from '@supabase/server/middleware/required-claims';
import type { Observable } from 'rxjs';

import { toNestGuard } from '../../../lib/supabase.guard.js';

export const SUPABASE_AUTH_CONFIG = Symbol('SUPABASE_AUTH_CONFIG');

/**
 * Verifies Supabase Auth Bearer JWTs against the project's JWKS endpoint
 * using the local `toNestGuard()` bridge and `withRequiredClaims()`.
 *
 * Important: a passing guard only proves the JWT is cryptographically valid.
 * It does NOT verify active organization membership or RBAC permissions.
 */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  private guardInstance: CanActivate | null = null;

  constructor(private readonly configService: ConfigService) {}

  private resolveConfig(): WithRequiredClaimsConfig {
    const supabaseUrl = this.configService.get<string>('supabase.url', '').trim();
    const configuredJwksUrl = this.configService
      .get<string>('supabase.jwksUrl', '')
      .trim();
    const configuredIssuer = this.configService
      .get<string>('supabase.jwtIssuer', '')
      .trim();
    const audience = this.configService
      .get<string>('supabase.jwtAudience', 'authenticated')
      .trim();

    if (!supabaseUrl && (!configuredJwksUrl || !configuredIssuer)) {
      throw new InternalServerErrorException({
        code: 'JWKS_NOT_CONFIGURED',
        message:
          'Supabase JWT verification is not configured. Set SUPABASE_URL (or SUPABASE_JWKS_URL and SUPABASE_JWT_ISSUER).',
      });
    }

    const base = supabaseUrl.replace(/\/+$/, '');
    const jwks = new URL(
      configuredJwksUrl || `${base}/auth/v1/.well-known/jwks.json`,
    );
    const issuer = configuredIssuer || fromSupabaseUrl(base);

    return {
      jwks,
      issuer,
      audience: audience || 'authenticated',
    };
  }

  private getGuard(): CanActivate {
    if (!this.guardInstance) {
      const GuardClass = toNestGuard([
        withRequiredClaims(this.resolveConfig()),
      ]);
      this.guardInstance = new GuardClass();
    }
    return this.guardInstance;
  }

  canActivate(
    context: ExecutionContext,
  ): boolean | Promise<boolean> | Observable<boolean> {
    return this.getGuard().canActivate(context);
  }
}
