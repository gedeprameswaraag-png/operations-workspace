# ADR-001: Authentication Identity and Employee Provisioning

- Status: **Accepted by Product Owner; pending team approval and implementation validation**

- Date: 2026-12-31
- Owner: Backend Lead / Product Owner
- Source: Project Handbook v1.1, sections 4, 7, 9.6, 11, 14.1 and decisions D-13 to D-16.

## Context

The product is multi-tenant. Employee accounts are provisioned by an authorized CEO/Admin. Employee profile, Auth identity, organization membership and job position are separate concepts. Supabase Auth manages credentials and sessions; NestJS owns authorization and tenant scope.

The product has two sign-in paths:
- **CEO and Admin:** standard Supabase Auth email + password sign-in.
- **Employee/Member:** username + temporary password issued by the system during account provisioning. Employees do not self-register or choose an initial password. They must change the temporary password on first successful login.

Supabase Auth password sign-in accepts email/phone identifiers, so employee username resolution must be handled securely without exposing an email mapping or inventing a guessable fake email.

## Proposed decision

1. Supabase Auth remains the credential and session provider for every account.
2. CEO/Admin use the standard email/password Supabase Auth flow. Their identity and organization permissions are still resolved and enforced by NestJS; a CEO/Admin label in the UI or Auth metadata is never sufficient authorization.
3. Employee/Member uses a dedicated username/password login flow. NestJS normalizes the username, applies rate limits and generic failure responses, resolves the private Auth identity mapping, and verifies credentials with Supabase Auth without returning the mapped email to the browser.
4. During employee provisioning, an authorized Admin/CEO creates the employee account server-side through NestJS. The system generates a random temporary password (or follows the approved secure credential issuance flow); the Admin/CEO delivers it once through an approved secure channel. The employee does not create a password during account creation.
5. The employee must change the temporary password immediately after first login. The application records a must-change-password state and blocks normal workspace use until the change succeeds.
6. Session delivery and storage for both sign-in paths must use the approved secure Supabase SSR/session strategy. The employee username flow requires a proof of concept for safely handing the authenticated Supabase session from NestJS to the web application.
7. Every private NestJS request verifies the Supabase JWT and then checks current active membership in PostgreSQL. A valid JWT alone does not grant organization access.
8. NestJS is the only trusted provisioning boundary and is the only runtime allowed to use the Supabase service-role key. Never persist plaintext passwords or password hashes in application tables.
9. No public employee self-registration endpoint is provided.
10. Employee account provisioning uses Supabase Auth as the
    credential provider. NestJS creates the Auth identity
    server-side using the service-role key, then persists the
    corresponding application User, OrganizationMember,
    EmployeeProfile and initial PositionAssignment records.
11. Because Supabase Auth and the application database do not
    share a transaction, provisioning must be implemented as
    a recoverable workflow with compensation, retry safety
    and reconciliation for partial failures.
12. Employee accounts created through provisioning must set
    `must_change_password = true`. The application blocks
    normal workspace access until the temporary password
    has been changed successfully.

13. The application database does not use a foreign key from
    `users.auth_provider_id` to Supabase `auth.users`.
    NestJS owns identity synchronization, retry handling,
    compensation and reconciliation.

## Required domain records

- User/Auth identity reference.
- Organization.
- OrganizationMember with organization scope, SystemRole and MemberStatus.
- EmployeeProfile with only approved operational fields.
- PositionAssignment with start/end timestamps and historical records.
- A credential lifecycle indicator (for example, must-change-password) stored server-side and associated with the provisioned account.

Do not finalize Prisma models or migrations until the team approves the complete schema, uniqueness constraints, lifecycle enums, and relationship cardinalities.

## Security requirements

- Username normalization and globally unique constraint.
- Username resolver is rate-limited and does not reveal whether a username exists.
- Password and token values never enter logs, URLs, query strings or audit events.
- Temporary credentials are random, shown/delivered once through an approved secure channel, and must be changed on first login.
- CEO/Admin and employee login flows must not be confused or allow privilege escalation by changing client-supplied role/flow values.
- Membership SUSPENDED/LEFT blocks requests immediately, even while an access token is unexpired.
- Session revocation and Auth account synchronization are explicit; membership is the source of truth for organization access.
- Audit employee creation, profile updates, position changes, suspension, departure, reactivation and credential reset.

## Open decisions / blockers

- **TBD:** Exact Supabase username-to-Auth identity strategy and secure SSR cookie handoff. Validate with a working proof of concept before adopting.
- **TBD:** Exact JWT verification mode and key configuration (JWKS asymmetric signing vs legacy shared JWT secret).
- **TBD:** CEO/Admin onboarding and recovery/reset process (email verification, invitation, MFA policy).
- **TBD:** Whether one user may have multiple organization memberships (handbook D-07 recommends yes).
- **TBD:** Session revocation mechanism and expected revocation latency.
- **TBD:** Employee number and username normalization/character rules.
- **TBD:** Whether Supabase Auth identities are deleted, banned, or retained on LEFT; historical application records must remain.

## Consequences

- CEO/Admin can use the standard Supabase email/password flow; no username resolver is needed for these roles.
- Employee username/password login needs a secure backend resolver because Supabase password sign-in does not accept username as the identifier.
- Auth and RBAC must be implemented separately.
- Organization scope must be resolved on the backend for each request.
- The implementation must include integration tests for cross-tenant access, suspended/left memberships, brute-force controls, and partial provisioning failures.
