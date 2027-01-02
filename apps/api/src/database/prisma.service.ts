import {
  Injectable,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../generated/prisma/client.js';

/**
 * Shared Prisma Client managed by the NestJS module lifecycle.
 *
 * Uses `@prisma/adapter-pg` (Prisma 7 driver adapter) with the `database.url`
 * value from `ConfigService`. Does not create database roles or run migrations.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const connectionString = configService
      .get<string>('database.url', '')
      .trim();

    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not configured. Set DATABASE_URL in the environment before initializing PrismaService.',
      );
    }

    const adapter = new PrismaPg({ connectionString });
    super({ adapter });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
