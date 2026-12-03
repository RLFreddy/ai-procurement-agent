# AI Procurement Agent

Prototype: an LLM reads three supplier quotes, code picks the cheapest valid purchase,
drafts one purchase order per supplier, and a person approves each order.

@AGENTS.md

## Commands

- `mise install` — Node 26.14.0, pnpm 12.25.1, TypeScript 7.0.2
- `pnpm dev` — starts local Postgres if needed, then Next.js
- `pnpm test` / `pnpm lint` / `pnpm typecheck` / `pnpm build`
- `pnpm check` — lint, typecheck, test and build in order (what CI runs)
- `pnpm format` — Biome auto-fix
- `pnpm db:reset` — empty the local database (runs, orders, approvals, LLM cache)
- `pnpm db:studio` — Drizzle Studio to browse the tables

## Rules

- The LLM reads and judges; code calculates; a person approves. The LLM never does arithmetic,
  never chooses quantities, has no tools, and nothing it returns can approve an order.
- Money is integer cents (PEN). IGV 18 % is computed once per order on the subtotal, half-up.
- Dependencies are pinned exactly (`.npmrc` save-exact). Never install `@rc`, `@beta` or `@next`.
- Drizzle: query-builder style (`db.select()`, `db.insert()`), not the relational query API.
- Server-only modules start with `import "server-only";` (Vitest aliases it to a stub).
- Code, comments, commits and prompts in English. UI strings in Spanish, in `src/ui/strings.ts`.
- `data/` holds the sample input files (fictitious data). Never commit `.env`.
- Tests never call the LLM; agent tests use fixtures in `test/fixtures/llm/`.
- Conventional Commits, one commit per finished change.
- Log notable AI mistakes and corrections in `docs/ai-log.md`.
