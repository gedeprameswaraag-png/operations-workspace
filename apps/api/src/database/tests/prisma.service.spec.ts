import { ConfigModule, ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';

import { PrismaModule } from '../prisma.module.js';
import { PrismaService } from '../prisma.service.js';

function createConfigServiceMock(databaseUrl: string) {
  return {
    get: <T>(key: string, defaultValue?: T): T =>
      (key === 'database.url' ? databaseUrl : defaultValue) as T,
  };
}

describe('PrismaModule & PrismaService', () => {
  it('throws a clear error when DATABASE_URL is not configured', () => {
    const configService = createConfigServiceMock('') as unknown as ConfigService;

    expect(() => new PrismaService(configService)).toThrowError(
      'DATABASE_URL is not configured',
    );
  });

  it('connects on module init and disconnects on module destroy without touching a real database', async () => {
    const configService = createConfigServiceMock(
      'postgresql://user:pass@127.0.0.1:5432/test_db',
    ) as unknown as ConfigService;

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        PrismaModule,
      ],
    })
      .overrideProvider(ConfigService)
      .useValue(configService)
      .compile();

    const prismaService = moduleRef.get(PrismaService);
    expect(prismaService).toBeDefined();

    const connectSpy = vi
      .spyOn(prismaService, '$connect')
      .mockResolvedValue(undefined);
    const disconnectSpy = vi
      .spyOn(prismaService, '$disconnect')
      .mockResolvedValue(undefined);

    await prismaService.onModuleInit();
    expect(connectSpy).toHaveBeenCalledTimes(1);
    expect(disconnectSpy).not.toHaveBeenCalled();

    await prismaService.onModuleDestroy();
    expect(disconnectSpy).toHaveBeenCalledTimes(1);
  });
});
