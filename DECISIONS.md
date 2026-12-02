# Decisions, AI usage and limitations

_Leer en español: [DECISIONS.es.md](DECISIONS.es.md)_

## Who does what

- **The LLM reads and judges.** It has two jobs: turn each quote (CSV or free-text email) into
  structured lines, and say for each attribute of the requested product whether the offer states
  it, contradicts it or does not say. These are the parts that need language understanding. Code
  turns those checks into the verdict (`accept`, `doubtful`, `reject`), so the same checks always
  give the same verdict.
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

- **In the product:** DeepSeek V4.1 Flash via OpenRouter, temperature 0, reasoning off, strict
  JSON schema with the allowed ids as enums, answers cached by a hash of the request. Code numbers
  the quote lines and requires one answer per line; a line that fails a check (schema, unit,
  numbers not in the text, a priced line marked as no offer) is asked again with the problem, at
  most twice, then shown as a warning. A small glossary (bond, resma, whiteboard marker, and what
  is _not_ one: permanent, paint, household) is added as data when its words appear. Each attribute
  check must quote the supplier's own words: whole words with at least one letter (a bare number
  may be the price or stock column) and, for a match, the attribute's number ("75", "500"). A quote
  that fails counts as not stated. This makes filling a gap harder, not impossible: the quote can
  still be the right words read the wrong way. `pnpm eval --runs N` measures it: the first version (one free
  answer per quote, reasoning on) was right in about 2 of 5 runs with 19,000 output tokens and
  47 s; the current one was right in 25 of 25 with about 4,000 output tokens and 10 s.
  `pnpm eval:matching` tests the judge alone on 31 hand-written offers that each change one detail
  (weight, tip, size, household instead of industrial, prompt injection in the text). Over 3 runs:
  none of the 24 offers that should not be bought was accepted in any run (95 % upper bound 14 %,
  counting each offer once because repeated runs are not independent), and 4 of 21 valid answers
  were `doubtful`, the safe side. The eval assumes the reading step was right. It found one false accept (household detergent accepted
  as industrial), now fixed.
- **While building:** Claude Code helped with design, plan, code and review. Everything was
  checked against the sample data. Notable corrections ([full log](docs/ai-log.md)): it kept
  switching the database layer until I settled it with adoption data and docs; it proposed a login
  screen the scope did not need; two expected values in the first tests were wrong and were
  recomputed by hand; shadcn installed caret version ranges that had to be pinned; hand-written
  LLM fixtures hid that the matching prompt never showed the quote text, which only the first real
  run revealed.

## Limitations

- No login: the approver types a name. A real system needs authentication and roles.
- One currency (PEN) and one tax rate.
- The input files are fixed in `data/`; there is no upload.
- The judge sees one quote line at a time. A CSV header, an email heading above a list, or a
  product split across two lines is not shown with it; such a line ends up `doubtful`, `reject` or
  a warning. Sending the header or neighbouring lines as context is the next step.
- The model can still misjudge whether two products are equivalent. The eval bounds that error
  but cannot rule it out; that is why `doubtful` lines are never bought and every order waits for a
  person.
- Approved orders are not emailed yet (optional extension).
