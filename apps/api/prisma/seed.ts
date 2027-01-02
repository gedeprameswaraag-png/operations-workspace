import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';

import { PrismaClient } from '../src/generated/prisma/client.js';

/**
 * Idempotent development seed script.
 *
 * Usage (development/test database ONLY):
 *   NODE_ENV=development pnpm --filter api exec tsx prisma/seed.ts
 *
 * Never runs against production (`NODE_ENV === 'production'`).
 * Uses placeholder UUIDs for `authProviderId` unless overridden via env vars so
 * real Supabase Auth identities can be reconciled without storing secrets.
 */
async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to run development seed in production.');
  }

  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL is required to run the seed script.');
  }

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const org = await prisma.organization.upsert({
      where: { slug: 'demo-operations' },
      update: {},
      create: {
        name: 'Demo Operations Workspace',
        slug: 'demo-operations',
        timezone: 'Asia/Jakarta',
        status: 'ACTIVE',
      },
    });

    const department = await prisma.department.upsert({
      where: {
        organizationId_normalizedName: {
          organizationId: org.id,
          normalizedName: 'operations',
        },
      },
      update: {},
      create: {
        organizationId: org.id,
        name: 'Operations',
        normalizedName: 'operations',
        description: 'Default seeded operations department',
        sortOrder: 0,
        status: 'ACTIVE',
      },
    });

    const position = await prisma.position.upsert({
      where: {
        organizationId_normalizedName: {
          organizationId: org.id,
          normalizedName: 'staff',
        },
      },
      update: {},
      create: {
        organizationId: org.id,
        departmentId: department.id,
        name: 'Staff',
        normalizedName: 'staff',
        description: 'Default seeded staff position',
        capacity: 10,
        status: 'ACTIVE',
      },
    });

    const seedUsers = [
      {
        authProviderId:
          process.env.SEED_CEO_AUTH_ID ??
          '00000000-0000-4000-8000-000000000001',
        username: 'demo.ceo',
        email: 'ceo.demo@example.invalid',
        fullName: 'Demo CEO',
        role: 'CEO' as const,
        employeeNumber: 'EMP-0001',
        mustChangePassword: false,
      },
      {
        authProviderId:
          process.env.SEED_ADMIN_AUTH_ID ??
          '00000000-0000-4000-8000-000000000002',
        username: 'demo.admin',
        email: 'admin.demo@example.invalid',
        fullName: 'Demo Admin',
        role: 'ADMIN' as const,
        employeeNumber: 'EMP-0002',
        mustChangePassword: false,
      },
      {
        authProviderId:
          process.env.SEED_MEMBER_AUTH_ID ??
          '00000000-0000-4000-8000-000000000003',
        username: 'demo.member',
        email: 'member.demo@example.invalid',
        fullName: 'Demo Member',
        role: 'MEMBER' as const,
        employeeNumber: 'EMP-0003',
        mustChangePassword: true,
      },
    ];

    const joinedDate = new Date('2027-01-01T00:00:00.000Z');

    for (const seedUser of seedUsers) {
      const user = await prisma.user.upsert({
        where: { username: seedUser.username },
        update: {},
        create: {
          authProviderId: seedUser.authProviderId,
          username: seedUser.username,
          email: seedUser.email,
          fullName: seedUser.fullName,
          mustChangePassword: seedUser.mustChangePassword,
        },
      });

      const membership = await prisma.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: org.id,
            userId: user.id,
          },
        },
        update: {},
        create: {
          organizationId: org.id,
          userId: user.id,
          systemRole: seedUser.role,
          status: 'ACTIVE',
          joinedAt: joinedDate,
        },
      });

      await prisma.employeeProfile.upsert({
        where: {
          memberId_organizationId: {
            memberId: membership.id,
            organizationId: org.id,
          },
        },
        update: {},
        create: {
          organizationId: org.id,
          memberId: membership.id,
          employeeNumber: seedUser.employeeNumber,
          fullName: seedUser.fullName,
          joinedAt: joinedDate,
        },
      });

      if (seedUser.role === 'MEMBER') {
        const existingAssignment = await prisma.positionAssignment.findFirst({
          where: {
            organizationId: org.id,
            memberId: membership.id,
            status: 'ACTIVE',
          },
          select: { id: true },
        });

        if (!existingAssignment) {
          await prisma.positionAssignment.create({
            data: {
              organizationId: org.id,
              memberId: membership.id,
              positionId: position.id,
              startAt: joinedDate,
              status: 'ACTIVE',
            },
          });
        }
      }
    }

    console.log(`Development seed completed for organization "${org.slug}".`);
  } finally {
    await prisma.$disconnect();
  }
}

await main();
