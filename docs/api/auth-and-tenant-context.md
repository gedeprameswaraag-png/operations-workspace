# API Contract: Authentication and Tenant Context

Status: Proposed baseline; finalize alongside ADR-001 and the permission matrix.

Base path: `/api/v1`

## Identity & Profile Endpoints (Decision: Option 1)

Authentication identity is explicitly separated from tenant-scoped application profile:

| Endpoint | Responsibility | Database access |
|---|---|---|
| `GET /api/v1/auth/me` | Returns verified identity claims from the Supabase Auth JWT (`membershipVerified: false`). | No |
| `GET /api/v1/me` | Returns application user profile, active organization context, membership status, and permissions (aligned with Handbook v1.1 section 8.2). | Yes |

Rationale: keeps `auth/me` lightweight for verifying authentication state while `me` serves as the authoritative tenant-scoped identity endpoint.

### Implemented Backend Foundation Endpoints

| Endpoint | Guards / Header | Permission | Notes |
|---|---|---|---|
| `GET /api/v1/health` | Public | None | Service health check. |
| `GET /api/v1/auth/me` | `SupabaseAuthGuard` | Authenticated JWT | JWT identity claims only (`membershipVerified: false`). |
| `POST /api/v1/auth/employee/login` | Public | None | Username + password login via Supabase Auth; never returns mapped email. |
| `POST /api/v1/auth/employee/change-password` | `SupabaseAuthGuard` | Authenticated JWT | Updates Supabase Auth password first, then clears `must_change_password`. |
| `POST /api/v1/auth/logout` | `SupabaseAuthGuard` | Authenticated JWT | Revokes current access token via Supabase Auth logout endpoint. |
| `GET /api/v1/me` | `SupabaseAuthGuard` (+ optional `X-Organization-Id`) | Authenticated JWT | User profile, memberships, active org context (if header supplied), permissions. |
| `POST /api/v1/employees` | `SupabaseAuthGuard`, `OrganizationContextGuard`, `PermissionGuard` | `employee:create` | Creates Supabase Auth identity + User + Member + EmployeeProfile (+ optional PositionAssignment) with compensation on DB failure. |
| `GET /api/v1/employees` | `SupabaseAuthGuard`, `OrganizationContextGuard`, `PermissionGuard` | `employee:read` | Lists employees scoped strictly to `X-Organization-Id`. |
| `GET /api/v1/employees/:id` | `SupabaseAuthGuard`, `OrganizationContextGuard`, `PermissionGuard` | `employee:read` | Fetches single employee scoped strictly to `X-Organization-Id`. |

## Authentication flows

### CEO/Admin — standard email/password

CEO and Admin sign in using their registered email address and password through the standard Supabase Auth email/password flow (using the approved Next.js SSR integration).

The API does not trust a role asserted by the client. After validating the Supabase access token, NestJS loads the current organization membership and system role from PostgreSQL. Email sign-in does not automatically make an account CEO or Admin.

### Employee/Member — username + temporary password

Employees are provisioned by an authorized CEO/Admin. They do not self-register and do not choose an initial password.

#### POST /auth/employee/login

Request:
```json
{
  "username": "employee-username",
  "password": "temporary-or-current-password"
}
```

- NestJS normalizes the username and resolves the private Auth identity mapping.
- The backend verifies the password through Supabase Auth without returning the mapped email to the browser.
- The resolver is rate-limited and returns generic authentication failures.
- The authenticated session is handed to the web application through the approved secure session strategy.

#### First-login password change

If the employee account has a pending temporary-password change, the API must restrict the session to the password-change flow. Normal workspace endpoints remain unavailable until the password is changed successfully.

#### POST /auth/employee/change-password

Requires the authenticated employee session and a valid new password according to the project's password policy. On success, clear the must-change-password state and allow normal access, subject to active membership and permissions.

### POST /auth/logout

Ends the current session and revokes/clears the relevant refresh/session credentials using the selected Supabase session strategy.

## Authenticated request context

NestJS verifies the bearer token (or the approved server-session integration), then constructs a trusted principal from the verified subject. The client cannot supply authoritative `user_id`, `system_role`, or `organization_id`.

An organization-scoped operation must use a selected organization identifier only as a selector; NestJS must verify an ACTIVE membership for the authenticated subject before using that organization context.

## Organization membership

The backend loads current membership state and system role from PostgreSQL on every private organization request. A valid token with no membership or an inactive membership is denied.

Canonical roles:
- `CEO`
- `ADMIN`
- `MEMBER`

Canonical membership lifecycle:
- `INVITED`
- `ACTIVE`
- `SUSPENDED`
- `LEFT`

Job positions are separate dynamic records and are not role values.

## Error and response conventions

The final shared API contract must define a stable error envelope, request/correlation ID, pagination, DTO validation, and error codes. Controllers must not contain business logic. All tenant-owned resource queries must include organization scope or an explicit same-tenant relationship check.

## Required security tests

- Missing, malformed, expired, wrong-issuer and invalid-signature token.
- Valid token but no membership.
- Membership INVITED, SUSPENDED or LEFT.
- Cross-tenant resource IDOR.
- Role escalation through body/query parameters.
- Employee username enumeration and brute-force attempts.
- Employee temporary password change required on first login.
- CEO/Admin email/password sign-in does not imply role privilege.
- Provisioning partial failure and reconciliation.
