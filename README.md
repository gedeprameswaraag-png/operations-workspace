# AI-Powered Universal Operations Workspace

A multi-tenant operations workspace for organizations to manage organization structure, employee accounts, meetings, minutes, AI-assisted draft tasks, human approvals, execution, evidence, blockers, calendar, and operational summaries.

## Project baseline

**The governing engineering baseline is Dokumen Induk Pengerjaan Tim v1.1 — Employee Account Management (31 December 2026).** Read it before implementing or changing a module.

- [Technical foundation](docs/architecture/foundation.md)
- [Authentication and tenant-context API contract](docs/api/auth-and-tenant-context.md)
- [ADR index](docs/decisions/README.md)
- [ADR-001: Auth identity and employee provisioning](docs/decisions/ADR-001-auth-identity-and-employee-provisioning.md)

The handbook is the product/engineering source of truth. Technical ADRs record implementation choices and must not silently override it.

## Architecture

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS, shadcn/ui and Lucide.
- **API:** NestJS modular monolith, TypeScript, REST API.
- **Database:** PostgreSQL through Prisma.
- **Authentication:** Supabase Auth.
- **Authorization:** NestJS RBAC and organization membership/tenant context.
- **Files:** Supabase Storage with private buckets and short-lived signed URLs.
- **AI:** OpenAI API through a backend orchestrator and allowlisted tools.
- **Background jobs:** Redis + BullMQ when required.

The browser must not connect directly to PostgreSQL. The backend is the authority for business rules, permissions, tenant scope and official writes. AI creates recommendations/drafts; humans approve official changes.

## Repository layout

- `apps/web` — Next.js frontend.
- `apps/api` — NestJS backend.
- `packages/shared` — shared contracts/types when adopted by the team.
- `docs` — architecture, decisions, API contracts and database documentation.

## Development

Install dependencies:

```bash
pnpm install
```

Run frontend:

```bash
pnpm dev:web
```

Run backend:

```bash
pnpm dev:api
```

## Non-negotiable engineering rules

- No direct pushes to `main`; use feature branches and reviewed pull requests.
- No secrets in Git, chat, screenshots or logs. Service-role and OpenAI keys are backend-only.
- All private API requests verify identity and current active membership.
- Never trust role or organization IDs supplied by the browser.
- All tenant-owned queries are organization-scoped.
- Schema changes require reviewed Prisma migrations.
- Keep Auth identity, application user, organization membership, employee profile and position assignment separate.
- Employee accounts are provisioned by authorized CEO/Admin; no employee self-registration.
- Preserve employee/task/evidence/audit history on offboarding.
- AI must not invent deadlines or bypass human approval.
