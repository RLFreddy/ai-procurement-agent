# AI usage log

How AI assistants were used to build this project, and what had to be corrected.
Tools: Claude Code (design, plan, implementation, review); DeepSeek V4.1 Flash via OpenRouter (runtime agent).

| Date | Task | What the AI produced | What was checked or corrected |
|---|---|---|---|
| 2026-12-01 | Design | Stack proposals (raw SQL, then Drizzle, then Prisma, then Drizzle again) | Flip-flopping caught by the author; settled with adoption data and docs research |
| 2026-12-01 | Design | Proposed a login screen | Not needed for the scope; removed |
| 2026-12-01 | Tests | Test expectations for two edge cases (doubtful markers, injected detergent price) | Recomputed by hand against the data: winners are A (S/ 300.00) and B (S/ 230.00) |
| 2026-12-01 | Setup | Scaffold via create-next-app 16.4.6 and shadcn 4.23.1 | shadcn added caret ranges; pinned exactly. Verified the new `cn` package is published by shadcn-ui |
| 2026-12-01 | Fixtures | LLM fixtures in `test/fixtures/llm/` | Hand-derived from the verified golden lines until an API key is available; `pnpm record-fixtures` replaces them with real model output |
| 2026-12-01 | Docs | README draft | Named a wrong button label and an unmeasured run time; checked against `src/ui/strings.ts` and removed |
| 2026-12-01 | Agent | Matching prompt that sent only the extracted description, not the quote text | First real run gave wrong orders (B S/ 177.00, C S/ 593.54); the hand-written fixtures had hidden it. Added the quote text and a prompt test |
| 2026-12-01 | Agent | One free-form extraction per quote and one verdict per line | Same input gave different results across runs at temperature 0 (about 2 of 5 golden). Researched, then redesigned: numbered lines with one answer each, targeted retries, attribute checks with the verdict computed in code, glossary as data |
| 2026-12-01 | Agent | Model answered "no offer" for every email line in 3 of 10 runs | Code now refuses "no offer" for a line with a written price; regression test. Then 20 of 20 golden |
| 2026-12-01 | Agent | Reasoning tokens were 88 % of the output | Reasoning turned off: about 19,000 → 3,600 output tokens and 47 s → 10 s per run, still golden |
| 2026-12-01 | Agent | Verdict rule marked the permanent marker `doubtful` when it was read without an item but contradicted the chosen one | Seen in the recorded real fixtures; a contradiction now rejects, and the offers table groups a line by the item it was judged against; regression tests |
| 2026-12-01 | Agent | Kind-of-product rule that accepted "a more generic name" | The new matching eval caught household detergent accepted as industrial detergent; every qualifier in the requested name must now be stated, plus a glossary rule; 0 false accepts in 72 |
| 2026-12-01 | Agent | Judge copied its evidence from the description written while reading, not from the quote | C's paper fell to doubtful because the quote says "(500 hojas cada paquete)"; the judge now sees only the quote text; prompt test, 5 of 5 golden |
| 2026-12-01 | Final review | Evidence check by plain substring; false-accept bound over runs | A fresh reviewer showed "500" from the stock column could prove "500 hojas", and that 72 correlated runs overstated the bound (5 % → 14 % over 24 distinct offers). Evidence now needs whole words, a letter and the attribute's number; a supported contradiction wins over a duplicate match; regression tests |
| 2026-12-02 | Eval | 24 distinct offers that should not be bought gave a weak bound (14 %) | Added 38 harder offers (negations, "indeleble", wet-erase, injected JSON, sold-out variants): 0 false accepts in 56, bound 6.4 %. "Indeleble" and "resma = pack of 500 sheets" added to the glossary after conservative misses; dropped one case whose right answer was arguable (recycled paper); 3 of 3 golden |
| 2026-12-02 | Review | Supplier codes fixed in the code (`A`, `B`, `C`) and a file map per supplier | Adding a supplier needed code changes. Suppliers now come from `proveedores.csv` and each quote is found by its file name; missing or unlisted files give a warning. Checked with a fourth supplier and a messy quote on the real model: three orders, totals matched the hand calculation |
| 2026-12-02 | Review | Input files fixed in `data/` and leftover settings for an email feature that was never built | The page now loads quote files by drag and drop before the analysis; uploads are checked by name, size and text encoding, kept in memory and re-checked on the server. Removed the unused `SMTP_URL` setting. Checked in a real browser: a PDF is refused, a fourth supplier gives three orders, a broken supplier list names its missing columns |
