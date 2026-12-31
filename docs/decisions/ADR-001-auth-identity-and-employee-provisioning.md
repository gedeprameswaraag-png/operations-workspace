# ADR-001: Authentication Identity and Employee Provisioning

- Status: **Proposed for team approval**
- Date: 2026-12-31
- Owner: Backend Lead / Product Owner
- Source: Project Handbook v1.1, sections 4, 7, 9.6, 11, 14.1 and decisions D-13 to D-16.

## Context

The product is multi-tenant. Employee accounts are provisioned by an authorized CEO/Admin. Employee profile, Auth identity, organization membership and job position are separate concepts. Supabase Auth manages credentials and sessions; NestJS owns authorization and tenant scope.

The handbook specifies username + temporary password for employee login. Supabase password sign-in uses an email/phone identifier, so username resolution must be designed without exposing an email mapping or inventing a guessable fake email.

## Proposed decision

1. Supabase Auth remains the credential and session provider.
2. NestJS is the only trusted provisioning boundary and is the only runtime allowed to use the Supabase service-role key.
3. The web client submits username/password to a dedicated HTTPS API endpoint. NestJS normalizes the username, applies rate limits and generic failure responses, resolves the private Auth identity mapping, and performs the Supabase password verification without returning the mapped email to the browser.
4. The resulting session is delivered to the web application over the authenticated HTTPS response and stored using the approved secure session strategy. Exact cookie/session handoff must be validated against the selected Supabase SSR integration before implementation.
5. Every private NestJS request verifies the Supabase JWT and then checks current active membership in PostgreSQL. A valid JWT alone does not grant organization access.
6. Admin/CEO provisioning uses a server-side workflow with compensation/reconciliation for partial failures. Never persist plaintext passwords or password hashes in application tables.
7. No public employee self-registration endpoint is provided.

## Required domain records

- User/Auth identity reference.
- Organization.
- OrganizationMember with organization scope, SystemRole and MemberStatus.
- EmployeeProfile with only approved operational fields.
- PositionAssignment with start/end timestamps and historical records.

Do not finalize Prisma models or migrations until the team approves the complete schema, uniqueness constraints, lifecycle enums, and relationship cardinalities.

## Security requirements

- Username normalization and globally unique constraint.
- Username resolver is rate-limited and does not reveal whether a username exists.
- Password and token values never enter logs, URLs, query strings or audit events.
- Temporary credentials are random, short-lived where supported, and must be changed on first login.
- Membership SUSPENDED/LEFT blocks requests immediately, even while a JWT is unexpired.
- Session revocation and Auth account synchronization are explicit; membership is the source of truth for organization access.
- Audit employee creation, profile updates, position changes, suspension, departure, reactivation and credential reset.

## Open decisions / blockers

- **TBD:** Exact Supabase username-to-Auth identity strategy and secure SSR cookie handoff. Validate with a working proof of concept before adopting.
- **TBD:** Exact JWT verification mode and key configuration (JWKS asymmetric signing vs legacy shared JWT secret).
- **TBD:** CEO/Admin invitation authority and permission granularity.
- **TBD:** Whether one user may have multiple organization memberships (handbook D-07 recommends yes).
- **TBD:** Session revocation mechanism and expected revocation latency.
- **TBD:** Employee number and username normalization/character rules.
- **TBD:** Whether Supabase Auth identities are deleted, banned, or retained on LEFT; historical application records must remain.

## Consequences

- Browser-side direct Supabase email/password sign-in is not sufficient for the username login contract.
- Auth and RBAC must be implemented separately.
- Organization scope must be resolved on the backend for each request.
- The implementation must include integration tests for cross-tenant access, suspended/left memberships, brute-force controls, and partial provisioning failures.
