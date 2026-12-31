# Database migrations

This folder contains the reviewed, version-controlled PostgreSQL migrations for the project.

- Apply migrations only to a local/development database first.
- Never apply a feature-branch migration directly to production.
- RLS and grants must be reviewed together. Browser roles receive no direct access to these foundation tables; NestJS is the trusted application boundary.
- Migration SQL is kept in sync with `apps/api/prisma/schema.prisma`. Prisma's generated migration diff must be reviewed because partial indexes and check constraints are expressed in SQL.
