import {
  generateKeyPairSync,
  sign as cryptoSign,
  type KeyObject,
} from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  Controller,
  Get,
  UseGuards,
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../../../database/prisma.service.js';
import { AuthModule } from '../../auth/auth.module.js';
import { SupabaseAuthGuard } from '../../auth/guards/supabase-auth.guard.js';
import { AuthorizationModule } from '../../authorization/authorization.module.js';
import { RequirePermissions } from '../../authorization/decorators/require-permissions.decorator.js';
import { PermissionGuard } from '../../authorization/guards/permission.guard.js';
import { PERMISSIONS } from '../../authorization/permissions.js';
import { MeModule } from '../../me/me.module.js';
import { MembershipModule } from '../../membership/membership.module.js';
import { CurrentOrganization } from '../decorators/current-organization.decorator.js';
import { OrganizationContextGuard } from '../guards/organization-context.guard.js';
import { OrganizationContextModule } from '../organization-context.module.js';
import type { VerifiedOrganizationContext } from '../organization-context.types.js';

const ORG_A_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ORG_B_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const ORG_SUSPENDED_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const ORG_OTHER_TENANT_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

const SUB_USER = '11111111-1111-4111-8111-111111111111';

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function signEs256Jwt(
  payload: Record<string, unknown>,
  privateKey: KeyObject,
  kid: string,
): string {
  const header = base64UrlEncode(
    JSON.stringify({ alg: 'ES256', typ: 'JWT', kid }),
  );
  const body = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = cryptoSign('sha256', Buffer.from(signingInput), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  });
  return `${signingInput}.${base64UrlEncode(signature)}`;
}

@Controller({ path: 'test-tenant', version: '1' })
class TestTenantController {
  @Get('protected-approve')
  @UseGuards(SupabaseAuthGuard, OrganizationContextGuard, PermissionGuard)
  @RequirePermissions(PERMISSIONS.STRUCTURE_APPROVE)
  approveStructure(@CurrentOrganization() org: VerifiedOrganizationContext) {
    return {
      organizationId: org.organizationId,
      role: org.systemRole,
    };
  }

  @Get('undeclared-permission')
  @UseGuards(SupabaseAuthGuard, OrganizationContextGuard, PermissionGuard)
  undeclared() {
    return { ok: true };
  }
}

describe('Auth, Organization Context, Authorization & Tenant Isolation (Integration)', () => {
  let jwksServer: Server;
  let app: INestApplication;
  let issuer: string;
  let validPrivateKey: KeyObject;
  const kid = 'integ-es256-key-1';
  const audience = 'authenticated';

  const findUserUnique = vi.fn();
  const findEmployeeProfileUnique = vi.fn();

  const buildToken = (sub = SUB_USER) => {
    const now = Math.floor(Date.now() / 1000);
    return signEs256Jwt(
      {
        sub,
        email: 'user@example.com',
        role: 'authenticated',
        iss: issuer,
        aud: audience,
        exp: now + 300,
      },
      validPrivateKey,
      kid,
    );
  };

  const makeMembership = (opts: {
    id: string;
    organizationId: string;
    systemRole: 'CEO' | 'ADMIN' | 'MEMBER';
    status: 'INVITED' | 'ACTIVE' | 'SUSPENDED' | 'LEFT';
    orgStatus?: 'DRAFT' | 'PENDING_APPROVAL' | 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED';
  }) => {
    const now = new Date('2027-01-02T00:00:00.000Z');
    return {
      id: opts.id,
      organizationId: opts.organizationId,
      userId: 'app-user-1',
      systemRole: opts.systemRole,
      status: opts.status,
      joinedAt: opts.status === 'ACTIVE' ? now : null,
      createdAt: now,
      updatedAt: now,
      organization: {
        id: opts.organizationId,
        name: `Org ${opts.id}`,
        slug: `org-${opts.id}`,
        timezone: 'Asia/Jakarta',
        status: opts.orgStatus ?? 'ACTIVE',
      },
    };
  };

  const makeDbUser = (memberships: ReturnType<typeof makeMembership>[]) => ({
    id: 'app-user-1',
    authProviderId: SUB_USER,
    username: 'andre',
    email: 'andre@example.com',
    fullName: 'Andre',
    avatarPath: null,
    mustChangePassword: false,
    memberships,
  });

  beforeAll(async () => {
    const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    validPrivateKey = pair.privateKey;
    const publicJwk = {
      ...pair.publicKey.export({ format: 'jwk' }),
      kid,
      use: 'sig',
      alg: 'ES256',
    };

    jwksServer = createServer((req, res) => {
      if (req.url === '/auth/v1/.well-known/jwks.json') {
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ keys: [publicJwk] }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    await new Promise<void>((resolve) => {
      jwksServer.listen(0, '127.0.0.1', () => resolve());
    });

    const address = jwksServer.address() as AddressInfo;
    const supabaseUrl = `http://127.0.0.1:${address.port}`;
    issuer = `${supabaseUrl}/auth/v1`;

    const configValues: Record<string, string> = {
      'supabase.url': supabaseUrl,
      'supabase.jwksUrl': `${supabaseUrl}/auth/v1/.well-known/jwks.json`,
      'supabase.jwtIssuer': issuer,
      'supabase.jwtAudience': audience,
    };

    const prismaMock = {
      user: { findUnique: findUserUnique },
      employeeProfile: { findUnique: findEmployeeProfileUnique },
    } as unknown as PrismaService;

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        AuthModule,
        MembershipModule,
        OrganizationContextModule,
        AuthorizationModule,
        MeModule,
      ],
      controllers: [TestTenantController],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: <T>(key: string, defaultValue?: T): T =>
          (key in configValues ? configValues[key] : defaultValue) as T,
      })
      .overrideProvider(PrismaService)
      .useValue(prismaMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    await app.init();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    findEmployeeProfileUnique.mockResolvedValue(null);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
    if (jwksServer) {
      await new Promise<void>((resolve, reject) => {
        jwksServer.close((err) => (err ? reject(err) : resolve()));
      });
    }
  });

  it('1. rejects missing token with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('X-Organization-Id', ORG_A_ID)
      .expect(401);
  });

  it('2. rejects invalid JWT with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', 'Bearer invalid-token')
      .set('X-Organization-Id', ORG_A_ID)
      .expect(401);
  });

  it('3. allows valid JWT on GET /api/v1/auth/me without DB', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${buildToken()}`)
      .expect(200);

    expect(res.body.data.authProviderId).toBe(SUB_USER);
    expect(res.body.data.membershipVerified).toBe(false);
    expect(findUserUnique).not.toHaveBeenCalled();
  });

  it('4. returns 403 USER_NOT_FOUND on org-scoped route and USER_NOT_FOUND on GET /api/v1/me', async () => {
    findUserUnique.mockResolvedValue(null);

    const orgRes = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_A_ID)
      .expect(403);
    expect(orgRes.body.code).toBe('USER_NOT_FOUND');

    const meRes = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${buildToken()}`)
      .expect(200);
    expect(meRes.body.data.membershipStatus).toBe('USER_NOT_FOUND');
    expect(meRes.body.data.user).toBeNull();
  });

  it('5. rejects missing or malformed X-Organization-Id with 400', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
      ]),
    );

    const missing = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .expect(400);
    expect(missing.body.code).toBe('MISSING_ORGANIZATION_ID');

    const invalid = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', 'not-a-uuid')
      .expect(400);
    expect(invalid.body.code).toBe('INVALID_ORGANIZATION_ID');
  });

  it('6. rejects SUSPENDED membership with 403 MEMBERSHIP_INACTIVE', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'SUSPENDED',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_A_ID)
      .expect(403);
    expect(res.body.code).toBe('MEMBERSHIP_INACTIVE');
  });

  it('7. rejects ACTIVE membership in SUSPENDED organization with 403 ORGANIZATION_INACTIVE', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_SUSPENDED_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
          orgStatus: 'SUSPENDED',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_SUSPENDED_ID)
      .expect(403);
    expect(res.body.code).toBe('ORGANIZATION_INACTIVE');
  });

  it('8. rejects cross-tenant organization ID with 403 ORGANIZATION_ACCESS_DENIED', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_OTHER_TENANT_ID)
      .expect(403);
    expect(res.body.code).toBe('ORGANIZATION_ACCESS_DENIED');
  });

  it('9. allows CEO with valid organization context and required permission', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_A_ID)
      .expect(200);

    expect(res.body).toEqual({
      organizationId: ORG_A_ID,
      role: 'CEO',
    });
  });

  it('10. denies MEMBER lacking STRUCTURE_APPROVE permission with 403 PERMISSION_DENIED', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'MEMBER',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/protected-approve')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_A_ID)
      .expect(403);
    expect(res.body.code).toBe('PERMISSION_DENIED');
  });

  it('11. denies endpoints without @RequirePermissions metadata by default (403)', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/test-tenant/undeclared-permission')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_A_ID)
      .expect(403);
    expect(res.body.code).toBe('PERMISSION_DENIED');
  });

  it('12. returns multiple active memberships on GET /api/v1/me without auto-selecting one', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
        makeMembership({
          id: 'm2',
          organizationId: ORG_B_ID,
          systemRole: 'MEMBER',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${buildToken()}`)
      .expect(200);

    expect(res.body.data.membershipStatus).toBe('ACTIVE_MEMBERSHIP_FOUND');
    expect(res.body.data.activeMemberships).toHaveLength(2);
    expect(res.body.data.activeOrganization).toBeNull();
    expect(res.body.data.permissions).toEqual([]);
  });

  it('13. returns scoped role & permissions on GET /api/v1/me when X-Organization-Id is explicitly selected', async () => {
    findUserUnique.mockResolvedValue(
      makeDbUser([
        makeMembership({
          id: 'm1',
          organizationId: ORG_A_ID,
          systemRole: 'CEO',
          status: 'ACTIVE',
        }),
        makeMembership({
          id: 'm2',
          organizationId: ORG_B_ID,
          systemRole: 'MEMBER',
          status: 'ACTIVE',
        }),
      ]),
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${buildToken()}`)
      .set('X-Organization-Id', ORG_B_ID)
      .expect(200);

    expect(res.body.data.activeOrganization.organizationId).toBe(ORG_B_ID);
    expect(res.body.data.activeOrganization.systemRole).toBe('MEMBER');
    expect(res.body.data.permissions).not.toContain(
      PERMISSIONS.STRUCTURE_APPROVE,
    );
    expect(res.body.data.permissions).toContain(PERMISSIONS.TASK_READ_OWN);
  });
});
