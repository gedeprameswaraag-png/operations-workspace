import { Injectable, UnauthorizedException } from '@nestjs/common';

import { PrismaService } from '../../database/prisma.service.js';
import { SupabaseAuthClientService } from './supabase-auth-client.service.js';

export interface EmployeeLoginResult {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  mustChangePassword: boolean;
}

/**
 * Handles employee username/password sign-in, first-login password change,
 * and logout via Supabase Auth. Never leaks internal email mappings or
 * distinguishes unknown username from wrong password.
 */
@Injectable()
export class EmployeeAuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseAuth: SupabaseAuthClientService,
  ) {}

  async loginWithUsername(
    rawUsername: string,
    password: string,
  ): Promise<EmployeeLoginResult> {
    const username = rawUsername.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        authProviderId: true,
        email: true,
        mustChangePassword: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.',
      });
    }

    let authIdentifier = user.email;
    if (!authIdentifier) {
      const adminUser = await this.supabaseAuth.getAdminUserById(
        user.authProviderId,
      );
      authIdentifier = adminUser?.email ?? null;
    }

    if (!authIdentifier) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.',
      });
    }

    const session = await this.supabaseAuth.signInWithPassword(
      authIdentifier,
      password,
    );

    return {
      accessToken: session.accessToken,
      refreshToken: session.refreshToken,
      tokenType: session.tokenType,
      expiresIn: session.expiresIn,
      mustChangePassword: user.mustChangePassword,
    };
  }

  async changePassword(
    authProviderId: string,
    newPassword: string,
  ): Promise<{ changed: true; mustChangePassword: false }> {
    const user = await this.prisma.user.findUnique({
      where: { authProviderId },
      select: { id: true },
    });

    if (!user) {
      throw new UnauthorizedException({
        code: 'USER_NOT_FOUND',
        message: 'Application user account was not found.',
      });
    }

    // Update Supabase Auth FIRST so the user is never unlocked if the provider fails.
    await this.supabaseAuth.updateAdminUserPassword(
      authProviderId,
      newPassword,
    );

    await this.prisma.user.update({
      where: { id: user.id },
      data: { mustChangePassword: false },
      select: { id: true },
    });

    return { changed: true, mustChangePassword: false };
  }

  async logout(authorizationHeader: string | undefined): Promise<{ loggedOut: true }> {
    const token =
      typeof authorizationHeader === 'string' &&
      authorizationHeader.startsWith('Bearer ')
        ? authorizationHeader.slice('Bearer '.length).trim()
        : '';

    if (token) {
      await this.supabaseAuth.signOut(token);
    }

    return { loggedOut: true };
  }
}
