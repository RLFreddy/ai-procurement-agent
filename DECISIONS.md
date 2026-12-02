# Decisions, AI usage and limitations

_Leer en español: [DECISIONS.es.md](DECISIONS.es.md)_

## Decisions

- **The LLM reads and judges; code calculates; a person approves.** The model turns each quote
  into structured lines and, for each attribute of a requested product, says whether the offer
  states it, contradicts it or does not say. Code turns those checks into a verdict (`accept`,
  `doubtful`, `reject`), converts prices to integer cents without IGV, finds the exact
  minimum-cost quantities (respecting stock and closed boxes) and computes IGV once per order.
  Only a person can approve an order, and only once.
- **A bounded agent in a fixed pipeline.** The agent reads and judges; it has no tools and cannot
  act, so it is easy to test and hard to misuse.
- **The model's answers are checked, not trusted.** Each line must cite the supplier's text, and
  its price, stock and pack size must appear in it. Each attribute check must quote the supplier's
  own words. Quote text is passed as data, never as instructions.
- **Stack:** Next.js 16 and TypeScript in one project; AI SDK with OpenRouter (DeepSeek V4.1
  Flash); PostgreSQL with Drizzle, where a primary key and a trigger make each approval single and
  immutable. Postgres starts embedded locally, so there is nothing to install.

## Assumptions

1. IGV is 18 %. B's prices include it and are divided by 1.18.
2. A quote without stock means unlimited stock; the UI shows a warning.
3. `doubtful` offers are not bought: A's and C's markers do not say they are for whiteboards.
4. Delivery time only breaks ties between equal costs; payment terms are shown, not compared.
5. Closed boxes are bought whole.

## How AI was used

- **In the product:** the model reads the quotes and judges equivalence, at temperature 0 with a
  strict JSON schema; a line that fails a check is asked again, at most twice. `pnpm eval` runs
  the real model on the sample files: 25 of 25 runs gave the expected orders. `pnpm eval:matching`
  tests the judge on 68 offers that each change one detail: no offer that should not be bought was
  accepted.
- **While building:** Claude Code for design, code and review. I checked each result against the
  data and corrected it when it was wrong ([log](docs/ai-log.md)). Main corrections: the first
  agent gave different answers between runs (about 2 of 5 correct) and was redesigned; it accepted
  household detergent as industrial; its evidence check could be fooled by a stock number; two
  expected test values were wrong and were recomputed by hand.

## Limitations

- No login: the approver types a name, and anyone who opens the page can run an analysis.
- Uploads take only `.csv` and `.txt` files with known names (no PDF, Excel or images) and are
  not saved: reloading the page goes back to the sample files.
- The judge sees one quote line at a time, without the CSV header or nearby lines.
- The model can still misjudge equivalence. That is why doubtful offers are not bought and every
  order waits for a person.
- Approved orders are not emailed (optional extension).
