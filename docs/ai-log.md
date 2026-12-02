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
