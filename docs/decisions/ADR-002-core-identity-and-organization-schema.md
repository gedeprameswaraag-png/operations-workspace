# ADR-002: Core Identity and Organization Schema

- Status: **Proposed schema implemented in feature branch; pending review and validation**
- Date: 2026-12-31
- Source: Project Handbook v1.1 and owner decisions recorded 2026-12-31.

## Approved owner decisions

1. Every application user receives a globally unique username. CEO/Admin still authenticate with email + password; Member uses username + system-issued temporary password.
2. Do not duplicate employment status. Organization membership status is the access/employment lifecycle for this foundation: INVITED, ACTIVE, SUSPENDED, LEFT.
3. Multiple CEO memberships are allowed in one organization. CEO is a membership-level role, not a singleton organization column.
4. Draft lifecycle enums are adopted for review:
   - Department: ACTIVE, ARCHIVED.
   - Position: ACTIVE, INACTIVE, ARCHIVED.
   - PositionAssignment: ACTIVE, ENDED, CANCELLED.

## Schema

Seven entities: Organization, User, OrganizationMember, EmployeeProfile, Department, Position, PositionAssignment.
Use UUID IDs, snake_case physical names, UTC timestamptz columns, explicit tenant ownership and organization-safe relationships.

## Constraints and invariants

- A user may have multiple organization memberships.
- Unique membership per organization/user.
- Every User has a globally unique normalized username (3–32 lowercase ASCII letters/digits/dot/underscore/hyphen; first character alphanumeric).
- Email is optional at application profile level but unique when present; CEO/Admin sign in with email.
- Employee number is unique within an organization.
- Employee profile is one-to-one with an organization membership.
- System roles are CEO, ADMIN, MEMBER and independent of job positions.
- Membership lifecycle is INVITED, ACTIVE, SUSPENDED, LEFT.
- LEFT preserves historical records and closes the current position assignment.
- One ACTIVE position assignment per member per organization; history remains in ended/cancelled rows.
- No plaintext passwords or password hashes are stored in
  application tables. The `must_change_password` field only
  tracks the temporary-password lifecycle.
- Cross-organization relations are prevented with composite foreign keys.
- Department and Position names are case-insensitive within
  an organization through a canonical `normalized_name`.
  Display names preserve their original casing.
- `normalized_name` must equal `lower(btrim(name))`, enforced
  by database check constraints.
- EmployeeProfile is one-to-one with OrganizationMember
  through the composite key `(member_id, organization_id)`.
- `auth_provider_id` is unique but intentionally has no
  foreign key to Supabase Auth.
- Employee provisioning explicitly sets
  `users.must_change_password = true`.

## Implementation notes

- apps/api/prisma/schema.prisma defines the seven Prisma models and canonical enum types.
- apps/api/prisma/migrations/20261231100000_core_identity_foundation/migration.sql adds PostgreSQL checks, a partial unique index for one active assignment, composite foreign keys and RLS.
- Direct browser access to these tables is intentionally revoked; NestJS is the trusted application access boundary.
- CEO/Admin count is intentionally unconstrained above one; no unique partial index on CEO role is added.
- NestJS runtime database credentials are a planned
  backend-only access mechanism. The migration connection
  currently uses the Supabase `postgres` role.
- Runtime role provisioning and its grants/policies are
  implementation tasks; no runtime role is created by this
  foundation migration.

## Validation still required before applying to any shared database

- Run Prisma 7 schema validation and client generation in the actual repository environment.
- Apply migration to an isolated development database and verify all seven tables, indexes, checks, FKs and RLS.
- Run cross-tenant integrity tests and verify the trusted NestJS DB connection still has required access.
- Review OrganizationStatus values against the complete handbook lifecycle.
- Confirm username format/length and email verification policy with product owner.
- Verify migration SQL and Prisma schema remain in sync.

No production migration has been applied.