# AI Procurement Agent

[![CI](https://github.com/RLFreddy/ai-procurement-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/RLFreddy/ai-procurement-agent/actions/workflows/ci.yml)
[![Node.js 26](https://img.shields.io/badge/node-26-5FA04E?logo=nodedotjs&logoColor=white)](#quick-start)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![by](https://img.shields.io/badge/by-RLFreddy-gray?logo=github)](https://github.com/RLFreddy)

An AI agent reads three supplier quotes, code picks the cheapest valid purchase, and a person
approves each purchase order before it counts.

_Leer en español: [README.es.md](README.es.md)_

![Demo: load a quote file, run the analysis, read why an offer was rejected, see the proposal and approve an order](docs/demo.gif)

_The whole flow in 25 seconds. The interface is in Spanish, like the sample data._

The sample data in `data/` has three quotes in different formats (two CSV
files with different columns, one plain-text email), a purchase request with four items, and a
supplier list. The app compares the offers in the same unit and without IGV, respects stock and
closed boxes, proposes the lowest-cost purchase with an explanation, drafts one order per supplier,
and records an explicit, immutable approval or rejection for each order.

**The split that matters:** the LLM reads and judges, code calculates, a person approves.

- The LLM turns each quote into structured lines (one answer per numbered line) and, for each
  attribute of the requested product, says whether the offer states it, contradicts it or does
  not say. Code turns those checks into a verdict (`accept`, `doubtful`, `reject`) with a reason.
- Every line must quote its source text; code checks that the quote exists in the file and that
  the price, stock and pack size appear in it.
- Code converts prices to cents without IGV, finds the exact minimum-cost allocation, builds the
  orders and computes IGV once per order.
- Nothing the LLM returns can approve an order. Only a person can, and only once.

Decisions, assumptions, AI usage and limitations: [DECISIONS.md](DECISIONS.md).

## Quick start

Requirements: [mise](https://mise.jdx.dev) (it installs Node 26.14.0, pnpm 12.25.1 and
TypeScript 7.0.2 from `mise.toml`). Postgres is **not** required: if nothing is listening on
port 5433, the app starts an embedded Postgres with its data in `.pgdata/`.

```bash
mise install
pnpm install
cp .env.example .env      # then paste an OpenRouter key into OPENROUTER_API_KEY
pnpm dev                  # migrates the database, then serves http://localhost:3000
```

Press **Ejecutar análisis** to analyse the sample files in `data/`. The first run calls the model;
repeated runs on the same files reuse the cached answers. Then, on each order, press **Aprobar** or **Rechazar** and type your name.
The UI is in Spanish, like the sample data.

No key? `pnpm seed:demo` stores a run built from the recorded model answers in
`test/fixtures/llm/`, so you can see the full flow without calling the model.

If port 3000 is busy: `pnpm dev --port 3100`.

To start over, `pnpm db:reset` deletes every analysis, order, approval and cached model answer in
the local database (it works while the app runs; refresh the page). `pnpm db:studio` opens Drizzle
Studio to browse the tables.

To analyse other files, drag `.csv` or `.txt` files onto the page before running. A file replaces
the sample with the same name. To add a supplier, load its quote as
`cotizacion_proveedor_<CODE>.csv` or `.txt` (any layout) and a `proveedores.csv` that lists it.
Loaded files are checked (name, size, text only) and never saved; no code changes are needed.

## Expected result

Two orders, none for supplier A:

| Order                    |    Subtotal |  IGV 18 % |           Total |
| ------------------------ | ----------: | --------: | --------------: |
| B · Comercial Lima Norte | S/ 2,160.00 | S/ 388.80 | **S/ 2,548.80** |
| C · Distribuidora Rimac  | S/ 1,719.00 | S/ 309.42 | **S/ 2,028.42** |

### Verify the totals by hand

Prices without IGV (B quotes with IGV, so its prices are divided by 1.18):

| Item                         | Requested | Valid offers, per unit without IGV                                                              | Bought                                                   |
| ---------------------------- | --------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| SOL-001 paper A4 75 g        | 200 packs | B 17.70 / 1.18 = **15.00** (stock 120) · C 152.00 / 10 = **15.20** (closed box of 10) · A 15.50 | B 120 × 15.00 = 1,800.00 · C 8 boxes × 152.00 = 1,216.00 |
| SOL-002 whiteboard marker    | 120 units | B 8.26 / 1.18 = 7.00 per pack of 4 = **1.75**                                                   | B 30 packs × 7.00 = 210.00                               |
| SOL-003 lever arch file      | 60 units  | C **7.20** (stock 40) · B 8.85 / 1.18 = **7.50** · A 7.80                                       | C 40 × 7.20 = 288.00 · B 20 × 7.50 = 150.00              |
| SOL-004 industrial detergent | 50 kg     | C **4.30** per kg · A 66.00 / 15 = 4.40 · B 135.70 / 1.18 / 25 = 4.60                           | C 50 × 4.30 = 215.00                                     |

- Order B: 1,800.00 + 210.00 + 150.00 = 2,160.00; IGV 388.80; total **2,548.80**.
- Order C: 1,216.00 + 288.00 + 215.00 = 1,719.00; IGV 309.42; total **2,028.42**.

Not bought, on purpose:

- A 70 g paper (wrong weight) and B permanent markers (not for whiteboards): rejected.
- A and C markers: the quote does not say they are for whiteboards or dry-erase, so they are
  `doubtful` and left out (see the assumptions in [DECISIONS.md](DECISIONS.md)).
- The last 80 paper packs from A would cost 1,240.00 against 1,216.00 for 8 boxes from C.

## Tests and checks

```bash
pnpm check       # all four below, in order (what CI runs)
pnpm test        # 151 tests: domain, agent (recorded LLM answers), database, actions
pnpm lint        # Biome
pnpm typecheck
pnpm build
pnpm eval        # optional: runs the real model and checks the totals above (needs a key)
pnpm eval:matching   # optional: tests the equivalence judge on 68 single-change offers
```

Tests never call the LLM. Database tests run against a real Postgres (embedded locally, a service
container in CI) in a separate `procurement_test` database. They prove that two concurrent
approvals of the same order end with exactly one success, and that approvals cannot be updated or
deleted.

## Project layout

```text
data/            sample input files (fictitious companies and emails)
src/domain/      pure code: parsing, money and IGV, optimizer, orders, explanations
src/agent/       LLM steps: extraction, matching, citation check, pipeline
src/db/          Drizzle schema, queries, local Postgres setup
src/app/         Next.js pages and server actions
src/components/  UI components (shadcn on Base UI)
src/ui/          Spanish UI strings
drizzle/         SQL migrations (including the approvals immutability trigger)
scripts/         dev wrapper, migrations, database reset, fixture recording, demo seed
test/            Vitest tests and fixtures
docs/            AI-usage log
```

## Stack

Next.js 16 · React 19 · TypeScript 7 · AI SDK 7 with OpenRouter (DeepSeek V4.1 Flash) · Zod 4 ·
Drizzle ORM · PostgreSQL 18 · Tailwind CSS 4 · shadcn/ui · Vitest · Biome · GitHub Actions.

All data in this repository is fictitious. No API keys are committed: the key lives in `.env`,
which git ignores.

## License

[MIT](LICENSE).

---

Built by [RLFreddy](https://github.com/RLFreddy)
