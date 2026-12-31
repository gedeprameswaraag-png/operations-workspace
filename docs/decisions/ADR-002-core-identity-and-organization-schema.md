# ADR-002: Core Identity and Organization Schema

- Status: **Proposed — not approved for migration**
- Date: 2026-12-31
- Owner: Backend Lead / Database Owner
- Source: Project Handbook v1.1, sections 6, 7, 9.6 and D-07, D-13 to D-16.

## Context

The application is multi-tenant. A user may belong to multiple organizations. Authentication identity, application user, organization membership, employee profile and position assignment are separate concepts. The current Prisma schema is empty apart from generator and PostgreSQL datasource configuration.

## Proposed decision

Adopt the seven foundation entities documented in `docs/database/data-dictionary-foundation.md`:

1. Organization
2. User
3. OrganizationMember
4. EmployeeProfile
5. Department
6. Position
7. PositionAssignment

Use UUID IDs, snake_case physical names, UTC timestamptz columns, explicit tenant ownership and organization-safe relationships.

## Constraints

- User may have multiple organization memberships (D-07).
- Unique membership per organization/user.
- Username globally unique after normalization.
- Employee number unique within an organization.
- Employee profile is one-to-one with an organization membership.
- System roles are CEO, ADMIN, MEMBER and are independent of job positions.
- Membership lifecycle is INVITED, ACTIVE, SUSPENDED, LEFT.
- LEFT preserves historical records and closes current position assignment.
- No credential/password fields in application tables.

## Open questions before migration

1. Is `users.username` nullable for CEO/Admin identities, or will all users receive usernames while only Member uses them for sign-in?
2. Should `employee_profiles.employment_status` be removed because membership status already carries INVITED/ACTIVE/SUSPENDED/LEFT, or is it intended to represent a separate HR employment state?
3. What are the allowed `department.status`, `position.status`, and `position_assignment.status` values?
4. Does CEO always belong to one organization only, or can a CEO user have multiple memberships under D-07?
5. Should username be stored in `users` (as dictionary states) or a separate credential-identifier table to support future sign-in methods?
6. What exact rules govern username characters, normalization, length, and reset?

## Consequences

No Prisma migration should be generated until the above questions are resolved and the permission matrix is reviewed. This prevents irreversible schema assumptions and conflicting lifecycle state.
