# UIGen — Claude Code Guide

AI-powered React component generator with live preview.

## Setup

```bash
npm run setup   # installs deps, generates Prisma client, runs migrations
npm run dev     # starts Next.js dev server on http://localhost:3000
```

## Common Commands

| Command | Description |
|---|---|
| `npm run dev` | Dev server with Turbopack |
| `npm run build` | Production build |
| `npm test` | Run Vitest tests |
| `npm run lint` | ESLint |
| `npm run db:reset` | Reset SQLite database (destructive) |

## Architecture

**Stack:** Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Prisma/SQLite · Anthropic Claude (via Vercel AI SDK)

**Key directories:**
- `src/app/` — Next.js routes; `[projectId]/` is the main editor page
- `src/app/api/chat/` — streaming AI chat endpoint (Vercel AI SDK)
- `src/actions/` — Next.js Server Actions (create/get projects)
- `src/lib/` — core logic
  - `auth.ts` — JWT-based auth helpers
  - `file-system.ts` — virtual in-memory file system (no disk writes)
  - `prisma.ts` — Prisma client singleton
  - `provider.ts` — Anthropic model provider setup
  - `tools/` — AI tool definitions (`file-manager.ts`, `str-replace.ts`)
  - `transform/` — JSX → JS transform for live preview (`jsx-transformer.ts`)
  - `prompts/` — system prompt templates
- `src/components/` — UI components (chat, editor, preview, header)
- `src/hooks/` — React hooks
- `prisma/schema.prisma` — SQLite schema: `User`, `Project`

**Data model:**
- `Project.messages` — JSON-serialized chat history
- `Project.data` — JSON-serialized virtual file system state
- Anonymous users can use the app; projects are tied to users only when signed in

## Environment

```
ANTHROPIC_API_KEY=  # optional; static code returned if absent
```

## Testing

Tests live in `src/**/__tests__/`. Uses Vitest + jsdom + Testing Library.

```bash
npm test
```
