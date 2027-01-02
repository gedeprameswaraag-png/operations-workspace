import {
  generateKeyPairSync,
  sign as cryptoSign,
  type KeyObject,
} from 'node:crypto';
import {
  createServer,
  type Server,
} from 'node:http';
import type { AddressInfo } from 'node:net';

import {
  VersioningType,
  type INestApplication,
} from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { PrismaService } from '../../../database/prisma.service.js';
import { AuthModule } from '../auth.module.js';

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

describe('AuthModule (ES256 JWKS)', () => {
  let jwksServer: Server;
  let app: INestApplication;
  let issuer: string;
  let validPrivateKey: KeyObject;
  let otherPrivateKey: KeyObject;
  const kid = 'test-es256-key-1';
  const audience = 'authenticated';

  beforeAll(async () => {
    const validPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const otherPair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    validPrivateKey = validPair.privateKey;
    otherPrivateKey = otherPair.privateKey;

    const publicJwk = {
      ...validPair.publicKey.export({ format: 'jwk' }),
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

    const moduleRef = await Test.createTestingModule({
      imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), AuthModule],
    })
      .overrideProvider(ConfigService)
      .useValue({
        get: <T>(key: string, defaultValue?: T): T =>
          (key in configValues ? configValues[key] : defaultValue) as T,
      })
      .overrideProvider(PrismaService)
      .useValue({
        user: {
          findUnique: vi.fn(),
          update: vi.fn(),
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: '1',
    });
    await app.init();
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

  it('rejects requests without an Authorization header with 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .expect(401);

    expect(res.body.code).toBe('MISSING_CREDENTIALS');
  });

  it('rejects malformed tokens with 401', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-jwt')
      .expect(401);

    expect(res.body.code).toBe('INVALID_JWT');
  });

  it('rejects tokens signed with an untrusted ES256 key', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signEs256Jwt(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        iss: issuer,
        aud: audience,
        exp: now + 300,
      },
      otherPrivateKey,
      kid,
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(res.body.code).toBe('INVALID_JWT');
  });

  it('rejects expired tokens with 401', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signEs256Jwt(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        iss: issuer,
        aud: audience,
        exp: now - 60,
      },
      validPrivateKey,
      kid,
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(res.body.code).toBe('INVALID_JWT');
  });

  it('rejects tokens with the wrong issuer', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signEs256Jwt(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        iss: 'https://wrong-project.supabase.co/auth/v1',
        aud: audience,
        exp: now + 300,
      },
      validPrivateKey,
      kid,
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(res.body.code).toBe('INVALID_JWT');
  });

  it('rejects tokens with the wrong audience', async () => {
    const now = Math.floor(Date.now() / 1000);
    const token = signEs256Jwt(
      {
        sub: '11111111-1111-4111-8111-111111111111',
        iss: issuer,
        aud: 'service_role',
        exp: now + 300,
      },
      validPrivateKey,
      kid,
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);

    expect(res.body.code).toBe('INVALID_JWT');
  });

  it('returns structured identity for a valid ES256 JWT', async () => {
    const now = Math.floor(Date.now() / 1000);
    const sub = '11111111-1111-4111-8111-111111111111';
    const token = signEs256Jwt(
      {
        sub,
        email: 'ceo@example.com',
        role: 'authenticated',
        session_id: 'sess-123',
        aal: 'aal1',
        iss: issuer,
        aud: audience,
        exp: now + 300,
      },
      validPrivateKey,
      kid,
    );

    const res = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .set('x-request-id', 'req_test_001')
      .expect(200);

    expect(res.body).toEqual({
      data: {
        authProviderId: sub,
        email: 'ceo@example.com',
        role: 'authenticated',
        sessionId: 'sess-123',
        aal: 'aal1',
        issuer,
        audience,
        expiresAt: new Date((now + 300) * 1000).toISOString(),
        membershipVerified: false,
      },
      meta: {
        requestId: 'req_test_001',
      },
    });
  });
});
