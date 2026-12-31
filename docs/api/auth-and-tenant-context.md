# API Contract: Authentication and Tenant Context

Status: Proposed baseline; finalize alongside ADR-001 and the permission matrix.

Base path: `/api/v1`

## Authentication

### POST /auth/login

Authenticates an employee using their username and password.

Request:
```json
{
  "username": "normalized-or-user-input",
  "password": "temporary-or-current-password"
}
```

Response contract (shape is provisional until SSR cookie strategy is proven):
- Authenticated session is established through a secure session handoff.
- Return only non-secret user/session metadata required by the client.
- Never return the resolved Supabase email address.
- Never log the password or access/refresh token.

Failure behavior:
- Use a generic authentication failure response for unknown username and incorrect password.
- Apply rate limiting and abuse controls.
- Do not disclose account existence or membership state through resolver-specific messages.

### POST /auth/logout

Ends the current session and revokes/clears the relevant refresh/session credentials using the selected Supabase session strategy.

### POST /auth/change-password

Requires an authenticated session. Enforces the first-login password-change requirement and the project's password policy.

## Authenticated request context

NestJS verifies the bearer token (or the approved server-session integration), then constructs a trusted principal from the verified subject. The client cannot supply authoritative `user_id`, `system_role`, or `organization_id`.

An organization-scoped operation must use a selected organization identifier only as a selector; NestJS must verify an ACTIVE membership for the authenticated subject before using that organization context.

## Organization membership

The backend loads current membership state and system role from PostgreSQL on every private organization request. A valid token with no active membership is denied.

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
- Username enumeration and brute-force attempts.
- Temporary password change on first login.
- Provisioning partial failure and reconciliation.
