# Database Foundation — Core Identity and Organization

Status: Proposed schema implemented in feature branch; pending validation.
Source: Project Handbook v1.1 and owner decisions recorded 2026-12-31.

## Database conventions
- PostgreSQL source of truth; Prisma 7 schema at apps/api/prisma/schema.prisma.
- UUID primary keys; snake_case physical names; UTC timestamptz(6).
- No passwords or password hashes in application tables.
- Reviewed, version-controlled migrations only.
- Tenant-owned relationships use composite foreign keys wherever possible.
- Browser roles receive no direct table grants; NestJS is the trusted API boundary.

## Entities

### organizations
- id UUID PK; name VARCHAR(160) required.
- slug VARCHAR(80), globally unique, lowercase kebab-case.
- timezone VARCHAR(64), defaults to Asia/Jakarta.
- status: DRAFT, PENDING_APPROVAL, ACTIVE, SUSPENDED, ARCHIVED.
- created_at and updated_at UTC timestamps.

### users
Global identity linked to Supabase Auth; separate from employee profile.
- id UUID PK; auth_provider_id UUID unique (Supabase Auth user ID).
- username VARCHAR(32), required and globally unique for ALL users.
- Username format: 3–32 characters, starts with a-z or 0-9, then a-z, 0-9, dot, underscore or hyphen.
- email VARCHAR(320), nullable and unique when present; CEO/Admin use email sign-in.
- full_name VARCHAR(160) required; avatar_path VARCHAR(512) nullable storage path.
- created_at and updated_at UTC timestamps.

### organization_members
Membership and authorization context per organization. A user can belong to multiple organizations; multiple CEO members per organization are allowed.
- id, organization_id, user_id UUIDs; organization and user FKs.
- system_role: CEO, ADMIN, MEMBER.
- status: INVITED, ACTIVE, SUSPENDED, LEFT (only lifecycle/access status; no duplicate employee employment status).
- joined_at nullable; created_at and updated_at UTC timestamps.
- Unique(organization_id, user_id).

### employee_profiles
Organization-scoped employee information, separate from Auth identity and membership.
- id, organization_id, member_id UUIDs; composite FK ensures member belongs to same organization.
- employee_number VARCHAR(40), unique within organization.
- full_name VARCHAR(160) required; date_of_birth DATE nullable.
- phone VARCHAR(32) nullable; contact_email VARCHAR(320) nullable; joined_at DATE required.
- Unique(member_id) and unique(organization_id, employee_number).
- No separate employment status; membership status is canonical.

### departments
- id UUID PK; organization_id UUID FK.
- name VARCHAR(120), unique within organization; description nullable; sort_order integer default 0.
- Draft status enum: ACTIVE, ARCHIVED.

### positions
- id UUID PK; organization_id UUID FK.
- Optional department_id; composite FK prevents cross-organization department links.
- name VARCHAR(120), unique within organization; optional description and non-negative capacity.
- Draft status enum: ACTIVE, INACTIVE, ARCHIVED.

### position_assignments
Historical link between organization member and position.
- id, organization_id, member_id, position_id UUIDs.
- Composite FKs ensure member and position belong to same organization.
- start_at required; end_at nullable.
- Draft status enum: ACTIVE, ENDED, CANCELLED.
- ACTIVE means end_at IS NULL; ENDED/CANCELLED require end_at.
- Partial unique index permits at most one ACTIVE assignment per member per organization.
- Never overwrite old assignment rows when changing positions or offboarding.

## Canonical enums
- OrganizationStatus: DRAFT, PENDING_APPROVAL, ACTIVE, SUSPENDED, ARCHIVED.
- SystemRole: CEO, ADMIN, MEMBER.
- MemberStatus: INVITED, ACTIVE, SUSPENDED, LEFT.
- DepartmentStatus (draft): ACTIVE, ARCHIVED.
- PositionStatus (draft): ACTIVE, INACTIVE, ARCHIVED.
- PositionAssignmentStatus (draft): ACTIVE, ENDED, CANCELLED.

## Cross-tenant integrity and access
- Every tenant-owned relation is organization-scoped.
- Composite FKs prevent positions, members, departments or employee profiles being linked across organizations.
- All private API reads/writes also require backend membership and permission checks.
- RLS is enabled on all seven tables and direct grants to anon/authenticated are revoked. Backend DB connection is the trusted access path.
- Test FK-level cross-tenant rejection and NestJS authorization.

## Out of scope
Meetings, minutes, tasks, approvals, notifications, audit events and AI tables remain for their respective module contracts.