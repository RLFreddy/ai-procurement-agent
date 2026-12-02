# Decisions, AI usage and limitations

_Leer en español: [DECISIONS.es.md](DECISIONS.es.md)_

## Who does what

- **The LLM reads and judges.** It has two jobs: turn each quote (CSV or free-text email) into
  structured lines, and judge whether each line is the requested product (`accept`, `doubtful`,
  `reject`) with a reason. These are the parts that need language understanding.
- **Code calculates.** It converts prices to integer cents without IGV, picks quantities with an
  exact optimizer (dynamic programming over units, respecting stock and closed boxes; ties go to
  less overbuy, then fewer suppliers, then faster delivery), and computes IGV once per order,
  rounded half-up. An LLM doing arithmetic would give totals nobody can trust.
- **A person approves.** Each order needs a name and an explicit decision. The database accepts one
  decision per order and a trigger blocks any change afterwards.

It is a fixed pipeline, not an autonomous loop: the model has no tools and cannot take actions.
That keeps it simple to test and hard to misuse.

## Stack

Next.js 16 with server actions keeps UI and backend in one TypeScript project. AI SDK 7 with
OpenRouter returns schema-checked objects and lets the model change through one env var.
PostgreSQL gives real constraints for the approval rules (a primary key against double approval,
a trigger for immutability), and it starts embedded locally, so nobody has to install a database.
Drizzle keeps queries close to SQL with full types; Prisma was considered but adds a generator
and its own schema language for little gain here. SQLite would be enough for one user, but its
concurrency and trigger behavior differ from the production database I would use.

## Assumptions

Where the data is unclear, these are the assumptions:

1. IGV is 18 %. Prices are compared without IGV; B's prices include it, so they are divided by
   1.18.
2. When a quote gives no stock (C, except lever arch files), stock is treated as unlimited and
   the UI shows a warning.
3. `doubtful` lines are not bought. A's and C's markers do not say they are for whiteboards or
   dry-erase, so they stay out. A person can see the reason in the offers table.
4. Payment terms and offer validity are shown but do not change the price comparison.
5. Delivery time only breaks ties between equal-cost options.
6. Closed boxes are bought whole (C sells paper only by the box of 10).

## Security

- Quote text is untrusted. It goes to the model wrapped as data, with an instruction that it is
  never an instruction. The output must match a Zod schema.
- Each line's quoted source text must exist in the original file, and its price, stock and pack
  size must appear in that quote; otherwise the line is dropped and shown as a warning. A test
  gives the pipeline a model answer with an invented price and checks that the line is dropped.
- Prices and quantities are always recomputed by code; nothing from the model approves an order.
- Inputs to server actions are validated with Zod. Keys live only in `.env`, which git ignores.

## How AI was used

- **In the product:** DeepSeek V4.1 Flash via OpenRouter, temperature 0, strict JSON schema, one
  retry on an invalid answer, answers cached by a hash of the request.
- **While building:** Claude Code helped with design, plan, code and review. Everything was
  checked against the sample data. Notable corrections ([full log](docs/ai-log.md)): it kept
  switching the database layer until I settled it with adoption data and docs; it proposed a login
  screen the scope did not need; two expected values in the first tests were wrong and were
  recomputed by hand; shadcn installed caret version ranges that had to be pinned.

## Limitations

- No login: the approver types a name. A real system needs authentication and roles.
- One currency (PEN) and one tax rate.
- The input files are fixed in `data/`; there is no upload.
- The model can still misjudge whether two products are equivalent. That is why `doubtful` lines
  are never bought and every order waits for a person.
- Approved orders are not emailed yet (optional extension).
