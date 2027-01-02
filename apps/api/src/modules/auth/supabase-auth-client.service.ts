import {
  BadGatewayException,
  Injectable,
  InternalServerErrorException,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface SupabaseAuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  userId: string;
}

export interface SupabaseAdminUser {
  id: string;
  email: string | null;
}

interface SupabaseTokenResponse {
  access_token?: string;
  refresh_token?: string;
  token_type?: string;
  expires_in?: number;
  user?: {
    id?: string;
  };
}

interface SupabaseAdminUserResponse {
  id?: string;
  email?: string;
}

/**
 * Server-side Supabase Auth REST client.
 *
 * Uses Node 22 native `fetch` so no extra SDK dependency is needed.
 * Never logs passwords, tokens, service-role keys, or mapped emails.
 */
@Injectable()
export class SupabaseAuthClientService {
  private readonly logger = new Logger(SupabaseAuthClientService.name);

  constructor(private readonly configService: ConfigService) {}

  private getBaseUrl(): string {
    const url = this.configService.get<string>('supabase.url', '').trim();
    if (!url) {
      throw new InternalServerErrorException({
        code: 'SUPABASE_NOT_CONFIGURED',
        message: 'SUPABASE_URL is not configured.',
      });
    }
    return url.replace(/\/+$/, '');
  }

  private getAnonKey(): string {
    const key = this.configService.get<string>('supabase.anonKey', '').trim();
    if (!key) {
      throw new InternalServerErrorException({
        code: 'SUPABASE_NOT_CONFIGURED',
        message: 'SUPABASE_ANON_KEY is not configured.',
      });
    }
    return key;
  }

  private getServiceRoleKey(): string {
    const key = this.configService
      .get<string>('supabase.serviceRoleKey', '')
      .trim();
    if (!key) {
      throw new InternalServerErrorException({
        code: 'SUPABASE_ADMIN_NOT_CONFIGURED',
        message: 'SUPABASE_SERVICE_ROLE_KEY is not configured.',
      });
    }
    return key;
  }

  async signInWithPassword(
    email: string,
    password: string,
  ): Promise<SupabaseAuthSession> {
    const baseUrl = this.getBaseUrl();
    const anonKey = this.getAnonKey();

    let response: Response;
    try {
      response = await fetch(
        `${baseUrl}/auth/v1/token?grant_type=password`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            apikey: anonKey,
          },
          body: JSON.stringify({ email, password }),
        },
      );
    } catch {
      this.logger.error('Failed to reach Supabase Auth token endpoint.');
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication provider is temporarily unavailable.',
      });
    }

    if (response.status === 400 || response.status === 401) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.',
      });
    }

    if (!response.ok) {
      this.logger.error(
        `Supabase Auth token endpoint returned status ${response.status}.`,
      );
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_ERROR',
        message: 'Authentication failed due to provider error.',
      });
    }

    const payload = (await response.json()) as SupabaseTokenResponse;
    if (
      !payload.access_token ||
      !payload.refresh_token ||
      !payload.user?.id
    ) {
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_ERROR',
        message: 'Incomplete session returned by authentication provider.',
      });
    }

    return {
      accessToken: payload.access_token,
      refreshToken: payload.refresh_token,
      tokenType: payload.token_type ?? 'bearer',
      expiresIn: payload.expires_in ?? 3600,
      userId: payload.user.id,
    };
  }

  async signOut(accessToken: string): Promise<void> {
    const baseUrl = this.getBaseUrl();
    const anonKey = this.getAnonKey();

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/logout`, {
        method: 'POST',
        headers: {
          apikey: anonKey,
          authorization: `Bearer ${accessToken}`,
        },
      });
    } catch {
      this.logger.error('Failed to reach Supabase Auth logout endpoint.');
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication provider is temporarily unavailable.',
      });
    }

    if (!response.ok && response.status !== 401) {
      this.logger.error(
        `Supabase Auth logout endpoint returned status ${response.status}.`,
      );
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_ERROR',
        message: 'Failed to revoke session with authentication provider.',
      });
    }
  }

  async createAdminUser(input: {
    email: string;
    password: string;
    emailConfirm?: boolean;
  }): Promise<SupabaseAdminUser> {
    const baseUrl = this.getBaseUrl();
    const serviceRoleKey = this.getServiceRoleKey();

    let response: Response;
    try {
      response = await fetch(`${baseUrl}/auth/v1/admin/users`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
        },
        body: JSON.stringify({
          email: input.email,
          password: input.password,
          email_confirm: input.emailConfirm ?? true,
        }),
      });
    } catch {
      this.logger.error('Failed to reach Supabase Auth admin create endpoint.');
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication provider is temporarily unavailable.',
      });
    }

    if (!response.ok) {
      this.logger.error(
        `Supabase Auth admin create returned status ${response.status}.`,
      );
      throw new BadGatewayException({
        code: 'AUTH_PROVISIONING_FAILED',
        message: 'Failed to create authentication identity.',
      });
    }

    const payload = (await response.json()) as SupabaseAdminUserResponse;
    if (!payload.id) {
      throw new BadGatewayException({
        code: 'AUTH_PROVISIONING_FAILED',
        message: 'Authentication provider did not return a user ID.',
      });
    }

    return {
      id: payload.id,
      email: payload.email ?? null,
    };
  }

  async getAdminUserById(authProviderId: string): Promise<SupabaseAdminUser | null> {
    const baseUrl = this.getBaseUrl();
    const serviceRoleKey = this.getServiceRoleKey();

    let response: Response;
    try {
      response = await fetch(
        `${baseUrl}/auth/v1/admin/users/${encodeURIComponent(authProviderId)}`,
        {
          method: 'GET',
          headers: {
            apikey: serviceRoleKey,
            authorization: `Bearer ${serviceRoleKey}`,
          },
        },
      );
    } catch {
      this.logger.error('Failed to reach Supabase Auth admin get endpoint.');
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication provider is temporarily unavailable.',
      });
    }

    if (response.status === 404) {
      return null;
    }

    if (!response.ok) {
      this.logger.error(
        `Supabase Auth admin get returned status ${response.status}.`,
      );
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_ERROR',
        message: 'Failed to retrieve authentication identity.',
      });
    }

    const payload = (await response.json()) as SupabaseAdminUserResponse;
    if (!payload.id) {
      return null;
    }

    return {
      id: payload.id,
      email: payload.email ?? null,
    };
  }

  async updateAdminUserPassword(
    authProviderId: string,
    newPassword: string,
  ): Promise<void> {
    const baseUrl = this.getBaseUrl();
    const serviceRoleKey = this.getServiceRoleKey();

    let response: Response;
    try {
      response = await fetch(
        `${baseUrl}/auth/v1/admin/users/${encodeURIComponent(authProviderId)}`,
        {
          method: 'PUT',
          headers: {
            'content-type': 'application/json',
            apikey: serviceRoleKey,
            authorization: `Bearer ${serviceRoleKey}`,
          },
          body: JSON.stringify({ password: newPassword }),
        },
      );
    } catch {
      this.logger.error('Failed to reach Supabase Auth admin update endpoint.');
      throw new BadGatewayException({
        code: 'AUTH_PROVIDER_UNAVAILABLE',
        message: 'Authentication provider is temporarily unavailable.',
      });
    }

    if (!response.ok) {
      this.logger.error(
        `Supabase Auth admin password update returned status ${response.status}.`,
      );
      throw new BadGatewayException({
        code: 'PASSWORD_CHANGE_FAILED',
        message: 'Failed to update password with authentication provider.',
      });
    }
  }

  async deleteAdminUser(authProviderId: string): Promise<void> {
    const baseUrl = this.getBaseUrl();
    const serviceRoleKey = this.getServiceRoleKey();

    const response = await fetch(
      `${baseUrl}/auth/v1/admin/users/${encodeURIComponent(authProviderId)}`,
      {
        method: 'DELETE',
        headers: {
          apikey: serviceRoleKey,
          authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );

    if (!response.ok && response.status !== 404) {
      this.logger.error(
        `Compensation deleteAdminUser failed with status ${response.status} for user ${authProviderId}.`,
      );
    }
  }
}
