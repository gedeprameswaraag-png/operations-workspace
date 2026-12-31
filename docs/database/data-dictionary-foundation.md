# Database Foundation — Core Identity and Organization

Status: **Proposed schema baseline — review required before migration**  
Source: Project Handbook v1.1, sections 6, 7, 9.6 and decisions D-07, D-13 to D-16.

This document covers only the foundation entities. It is not the complete MVP schema.

## Database conventions

- PostgreSQL is the source of truth.
- UUID primary keys.
- Physical table/column names use snake_case; Prisma models use PascalCase with `@map` / `@@map`.
- Store timestamps as UTC `timestamptz`; Prisma uses `DateTime @db.Timestamptz(6)`.
- Transactional tables have `created_at` and `updated_at` unless lifecycle/audit semantics require otherwise.
- No password or password hash in application tables.
- All schema changes require reviewed Prisma migrations.
- Tenant-owned relations must be constrained and validated to prevent cross-organization references.

## Core entities

### organizations

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| name | text | No | Display name |
| slug | text | No | Unique normalized identifier |
| timezone | text | No | IANA timezone |
| status | OrganizationStatus | No | DRAFT, PENDING_APPROVAL, ACTIVE, SUSPENDED, ARCHIVED |
| created_at / updated_at | timestamptz | No | UTC |

### users

Global application identity linked to Supabase Auth. Not an employee profile.

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| auth_provider_id | UUID | No | Unique Supabase Auth user ID |
| username | text | Yes | Globally unique after normalization; required for employee username login |
| email | text | Yes | Nullable; CEO/Admin use email sign-in |
| full_name | text | No | User's display name |
| avatar_path | text | Yes | Storage path, not public URL |
| created_at / updated_at | timestamptz | No | UTC |

**Review point:** username is nullable for identities that do not use employee username sign-in; when present it is globally unique. Enforce case-insensitive normalized uniqueness with a database constraint/index, not only application validation.

### organization_members

Membership and authorization context per organization. One user can belong to multiple organizations (D-07).

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| organization_id | UUID | No | FK organizations |
| user_id | UUID | No | FK users |
| system_role | SystemRole | No | CEO, ADMIN, MEMBER |
| status | MemberStatus | No | INVITED, ACTIVE, SUSPENDED, LEFT |
| joined_at | timestamptz | Yes | UTC |
| created_at / updated_at | timestamptz | No | UTC |

Constraint: unique(organization_id, user_id).

### employee_profiles

Organization-scoped personnel data; separate from Auth identity and membership.

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| organization_id | UUID | No | FK organizations |
| member_id | UUID | No | FK organization_members; unique |
| employee_number | text | No | Unique within organization |
| full_name | text | No | Required |
| date_of_birth | date | Yes | Optional; never persist calculated age |
| phone | text | Yes | Optional |
| contact_email | text | Yes | Optional |
| joined_at | timestamptz | No | Employment start |
| employment_status | text/enum | No | Exact allowed values require alignment with member lifecycle |
| created_at / updated_at | timestamptz | No | UTC |

Constraint: unique(organization_id, employee_number); unique(member_id). The FK should be organization-safe: employee profile organization must equal the organization of its member.

### departments

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| organization_id | UUID | No | FK organizations |
| name | text | No | Organization-scoped name |
| description | text | Yes | Optional |
| sort_order | integer | No | Default 0 |
| status | text/enum | No | Canonical department status needs confirmation |
| created_at / updated_at | timestamptz | No | UTC |

### positions

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| organization_id | UUID | No | FK organizations |
| department_id | UUID | Yes | FK departments in same organization |
| name | text | No | Job position, not system role |
| capacity | integer | Yes | Optional capacity |
| status | text/enum | No | Canonical position status needs confirmation |
| created_at / updated_at | timestamptz | No | UTC |

### position_assignments

Historical member-to-position relation. Never overwrite previous assignment when a member changes position or leaves.

| Column | Proposed type | Null | Rule |
|---|---|---:|---|
| id | UUID | No | PK |
| organization_id | UUID | No | FK organizations |
| position_id | UUID | No | FK positions in same organization |
| member_id | UUID | No | FK organization_members in same organization |
| start_at | timestamptz | No | Effective start |
| end_at | timestamptz | Yes | Null while current |
| status | text/enum | No | Canonical assignment status needs confirmation |
| created_at / updated_at | timestamptz | No | UTC |

## Canonical enums from the handbook

- `SystemRole`: CEO, ADMIN, MEMBER
- `MemberStatus`: INVITED, ACTIVE, SUSPENDED, LEFT
- `OrganizationStatus`: DRAFT, PENDING_APPROVAL, ACTIVE, SUSPENDED, ARCHIVED

Department, position, employment, and position-assignment status values are not fully specified in the handbook excerpt and must not be invented before review.

## Cross-tenant integrity

At minimum:
- `organization_members`: unique(organization_id, user_id).
- `employee_profiles`: unique(organization_id, employee_number); unique(member_id).
- `positions.department_id` must reference a department in the same organization.
- `position_assignments.position_id` and `member_id` must belong to the same organization as the assignment.
- All organization-owned lookups must include organization scope.
- Implement composite foreign keys where practical; otherwise enforce same-tenant relation in a transactional service and integration tests.

## Explicitly not included yet

No meetings, minutes, tasks, approvals, notifications, audit logs, or AI tables are introduced in this foundation slice. They will be added with their owning module contracts.
