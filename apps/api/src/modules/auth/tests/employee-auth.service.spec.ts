import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../../../database/prisma.service.js';
import { EmployeeAuthService } from '../employee-auth.service.js';
import { SupabaseAuthClientService } from '../supabase-auth-client.service.js';

describe('EmployeeAuthService', () => {
  const findUnique = vi.fn();
  const update = vi.fn();
  const signInWithPassword = vi.fn();
  const getAdminUserById = vi.fn();
  const updateAdminUserPassword = vi.fn();
  const signOut = vi.fn();

  let service: EmployeeAuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new EmployeeAuthService(
      { user: { findUnique, update } } as unknown as PrismaService,
      {
        signInWithPassword,
        getAdminUserById,
        updateAdminUserPassword,
        signOut,
      } as unknown as SupabaseAuthClientService,
    );
  });

  it('rejects unknown username with generic INVALID_CREDENTIALS', async () => {
    findUnique.mockResolvedValue(null);

    await expect(
      service.loginWithUsername('Unknown.User', 'password123'),
    ).rejects.toMatchObject({
      response: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.',
      },
    });
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it('returns session tokens and mustChangePassword without exposing email', async () => {
    findUnique.mockResolvedValue({
      id: 'u1',
      authProviderId: 'sub-1',
      email: 'internal-employee@example.com',
      mustChangePassword: true,
    });
    signInWithPassword.mockResolvedValue({
      accessToken: 'access-tok',
      refreshToken: 'refresh-tok',
      tokenType: 'bearer',
      expiresIn: 3600,
      userId: 'sub-1',
    });

    const result = await service.loginWithUsername('  Employee.One ', 'TempPass!1234');

    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { username: 'employee.one' } }),
    );
    expect(result).toEqual({
      accessToken: 'access-tok',
      refreshToken: 'refresh-tok',
      tokenType: 'bearer',
      expiresIn: 3600,
      mustChangePassword: true,
    });
    expect(Object.keys(result)).not.toContain('email');
  });

  it('does not clear mustChangePassword when Supabase password update fails', async () => {
    findUnique.mockResolvedValue({ id: 'u1' });
    updateAdminUserPassword.mockRejectedValue(new Error('provider failed'));

    await expect(
      service.changePassword('sub-1', 'NewStrongPassword!123'),
    ).rejects.toThrow('provider failed');

    expect(update).not.toHaveBeenCalled();
  });

  it('clears mustChangePassword only after Supabase password update succeeds', async () => {
    findUnique.mockResolvedValue({ id: 'u1' });
    updateAdminUserPassword.mockResolvedValue(undefined);
    update.mockResolvedValue({ id: 'u1' });

    const result = await service.changePassword('sub-1', 'NewStrongPassword!123');

    expect(updateAdminUserPassword).toHaveBeenCalledWith(
      'sub-1',
      'NewStrongPassword!123',
    );
    expect(update).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { mustChangePassword: false },
      select: { id: true },
    });
    expect(result).toEqual({ changed: true, mustChangePassword: false });
  });
});
