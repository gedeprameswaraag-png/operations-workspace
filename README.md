# AI-Powered Universal Operations Workspace

A multi-tenant operations workspace designed to help organizations manage meetings, decisions, tasks, approvals, evidence, and operational workflows with AI assistance.

## Core Features

- Organization and member management
- Meetings and meeting minutes
- AI-assisted task extraction
- Human approval and task distribution
- Task tracking, blockers, and evidence
- Calendar and operational digest

## Tech Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- shadcn/ui

### Backend
- NestJS
- PostgreSQL
- Prisma ORM
- Supabase Auth and Storage
- Redis and BullMQ

### AI
- OpenAI API
- Audio transcription

## Repository Structure

- `apps/web` — frontend application
- `apps/api` — backend application
- `packages/shared` — shared types and contracts
- `docs/decisions` — technical decisions
- `docs/api` — API documentation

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

## Development Principles

- Human approval is required for official AI-generated actions.
- Every task should be traceable to its source.
- Organization data must be isolated between tenants.
- Backend authorization is mandatory.
- Database schema changes require reviewed migrations.
