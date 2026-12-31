# Foundation Architecture

Status: Baseline derived from Project Handbook v1.1  
Last updated: 2026-12-31

## Product boundary

AI-Powered Universal Operations Workspace is a multi-tenant operations application for organizations. The MVP connects organization structure, employee accounts, meetings, minutes, AI-assisted draft action items, human approval, task execution, evidence, blockers, calendar, and operational summaries.

The first release is a modular monolith. Do not introduce microservices.

## System responsibilities

| Layer | Responsibility | Must not do |
|---|---|---|
| Next.js web | UI, routing, forms, session-aware rendering, REST API client | Connect directly to PostgreSQL or decide authoritative permissions |
| NestJS API | Authentication verification, authorization, business rules, tenant context, validation, audit events | Trust tenant or role values supplied by the browser |
| PostgreSQL + Prisma | Transactional domain data and relations | Be accessed directly by the browser |
| Supabase Auth | Credential verification, identity and session lifecycle | Act as the source of organization role or employee profile |
| Supabase Storage | Private audio, attachments and task evidence | Expose permanent public URLs for private files |
| OpenAI | Structured recommendations, extraction and summaries | Directly write official records or access the database |
| Redis + BullMQ | Deferred and retryable jobs when introduced | Carry large file contents |

## Identity model

Keep these concepts separate:

1. **Auth identity** — Supabase-managed credentials and sessions.
2. **User** — application reference to an authenticated identity.
3. **Organization member** — a user's relationship to one organization, including membership status and system role.
4. **Employee profile** — organization-scoped personnel information.
5. **Position assignment** — time-bounded department/position assignment history.

A position is a job title (for example, Cook or Cashier), never a system role.

## Authentication paths

- **CEO/Admin:** standard Supabase Auth email + password sign-in. A successful email/password login does not itself grant CEO/Admin authority; NestJS resolves role and active organization membership from PostgreSQL.
- **Employee/Member:** username + system-issued temporary password. Employees do not self-register or create their initial password. The temporary password must be changed on first login.
- Both paths produce Supabase-authenticated identities/sessions and are subject to the same backend JWT verification, membership, tenant-scope and permission checks.
- NestJS provisions employee identities using the service-role key. The key is backend-only and never exposed to Next.js browser code.

## Request security pipeline

Private API requests follow this order:

`JwtAuthGuard -> OrganizationContextGuard -> PermissionGuard/resource policy -> DTO validation -> Controller -> Service -> Prisma`

- Verify JWT signature, issuer, audience and expiry against the Supabase project's published signing keys/configuration.
- Resolve the authenticated user from the verified subject; never accept a user ID as proof of identity.
- Resolve active organization membership from the database for each private request.
- Reject SUSPENDED and LEFT membership even if an old access token remains valid.
- Validate that every referenced resource belongs to the selected organization.
- Derive organization scope from verified membership, not body/query parameters.
- Use least privilege and deny by default.
- RLS may be added as defense-in-depth; it does not replace NestJS authorization.

## Employee lifecycle

The organization provisions employee accounts. Employee self-registration is not part of the employee-account flow.

- Admin/CEO creates the employee through the API after permission and tenant checks.
- Provisioning creates/links Auth identity, application user, organization membership, employee profile and initial position assignment as one recoverable workflow.
- Membership lifecycle: INVITED, ACTIVE, SUSPENDED, LEFT.
- Temporary credentials must be random, delivered through a safe channel, and changed on first login.
- Position changes close the previous assignment and create a new dated assignment; never overwrite history.
- SUSPENDED and LEFT revoke access promptly. LEFT ends active assignments but preserves historical records, tasks, evidence and audit logs.
- Reactivation is an explicit audited action; create a new position assignment where applicable.

## AI safety boundary

AI may read permitted context and produce validated drafts. It must not directly update official records, invent deadlines, bypass approval, or call tools outside a backend allowlist. Human approval remains authoritative.

## Repository alignment observations

The initial repository currently has:
- Next.js App Router under `apps/web/app` (not `apps/web/src/app` as drawn in the handbook).
- NestJS under `apps/api/src`.
- Prisma schema under `apps/api/prisma/schema.prisma`.
- No implemented domain schema yet.
- No `packages/contracts` directory yet.

These are implementation observations, not permission to silently change the approved structure. Align the repository layout with the team before adding cross-app contracts or moving existing files.
