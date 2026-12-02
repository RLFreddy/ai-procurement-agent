// Measures the equivalence judge alone on hand-written offers (evals/matching-cases.json), each one
// changing a single detail of a requested product. Calls the real LLM; the tests never do.
//   pnpm eval:matching            → one run
//   pnpm eval:matching --runs 3   → repeats it and shows which cases change between runs
// Exits 1 if any offer that should not be bought comes back as "accept".
import { existsSync, readFileSync } from "node:fs";
import { matchProducts } from "../src/agent/match-products";
import { createStructuredCall } from "../src/agent/structured-call";
import { parseRequest } from "../src/domain/parse-inputs";
import type { QuoteLine, Verdict } from "../src/domain/types";
import { confusion, VERDICTS, wilson } from "./stats";

type Case = { id: string; item: string; text: string; expected: Verdict; why: string };

if (existsSync(".env")) process.loadEnvFile(".env");
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) {
  console.error("Falta OPENROUTER_API_KEY en .env");
  process.exit(1);
}
const runsArg = process.argv.indexOf("--runs");
const runs = runsArg > 0 ? Number(process.argv[runsArg + 1]) : 1;
const model = process.env.AI_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1017";
const BATCH = 5; // about the size of one supplier quote

const request = parseRequest(readFileSync("data/solicitud_compra.csv", "utf8"));
const cases: Case[] = JSON.parse(readFileSync("evals/matching-cases.json", "utf8"));
const tokens = { input: 0, output: 0, calls: 0 };
const call = createStructuredCall({
  apiKey,
  model,
  onUsage: (_name, usage) => {
    tokens.input += usage.inputTokens ?? 0;
    tokens.output += usage.outputTokens ?? 0;
    tokens.calls++;
  },
});

/** Each case as the quote line the reading step would produce (prices do not matter here). */
const lineOf = (c: Case, k: number): QuoteLine => ({
  lineId: `L-${k + 1}`,
  supplierId: "A",
  supplierSku: null,
  requestItemId: c.item,
  description: c.text,
  packSize: 1,
  baseUnit: request.find((i) => i.id === c.item)?.unit ?? "unidad",
  price: 1,
  includesIgv: false,
  stockPacks: null,
  minOrderPacks: 1,
  sourceText: c.text,
});

async function runOnce(): Promise<Map<string, { got: Verdict; reason: string }>> {
  const batches: Case[][] = [];
  for (let i = 0; i < cases.length; i += BATCH) batches.push(cases.slice(i, i + BATCH));
  const answers = await Promise.all(
    batches.map(async (batch) => {
      const lines = batch.map(lineOf);
      const matches = await matchProducts(call, { request, lines });
      return batch.map((c, k) => {
        const m = matches.find((x) => x.lineId === lines[k].lineId);
        return [c.id, { got: m?.verdict ?? "doubtful", reason: m?.reason ?? "" }] as const;
      });
    }),
  );
  return new Map(answers.flat());
}

const allRuns: Map<string, { got: Verdict; reason: string }>[] = [];
for (let r = 1; r <= runs; r++) {
  const started = Date.now();
  const got = await runOnce();
  allRuns.push(got);
  const result = confusion(cases.map((c) => ({ ...c, got: got.get(c.id)?.got ?? "doubtful" })));
  console.log(
    `run ${r}/${runs}: ${result.correct}/${cases.length} correct, false accepts: ${result.falseAccepts.join(", ") || "none"} (${((Date.now() - started) / 1000).toFixed(1)} s)`,
  );
  for (const c of cases) {
    const g = got.get(c.id);
    if (g && g.got !== c.expected)
      console.log(`   ${c.id}: expected ${c.expected}, got ${g.got} — ${g.reason}`);
  }
}

const rows = allRuns.flatMap((got) =>
  cases.map((c) => ({ id: c.id, expected: c.expected, got: got.get(c.id)?.got ?? "doubtful" })),
);
const total = confusion(rows);
console.log(`\nExpected (rows) against got (columns), ${runs} run(s) × ${cases.length} cases:`);
console.log(`            ${VERDICTS.map((v) => v.padStart(9)).join("")}`);
for (const e of VERDICTS)
  console.log(
    `${e.padEnd(12)}${VERDICTS.map((g) => String(total.matrix[e][g]).padStart(9)).join("")}`,
  );

const [, high] = wilson(total.falseAccepts.length, total.shouldNotAccept);
console.log(
  `\nCorrect: ${total.correct}/${rows.length}. False accepts: ${total.falseAccepts.length}/${total.shouldNotAccept} offers that should not be bought (95 % upper bound ${(high * 100).toFixed(1)} %).`,
);
if (runs > 1) {
  for (const c of cases) {
    const seen = allRuns.map((got) => got.get(c.id)?.got);
    if (new Set(seen).size > 1) console.log(`changes: ${c.id} → ${seen.join(", ")}`);
  }
}
console.log(
  `Tokens per run: ${Math.round(tokens.input / runs)} in, ${Math.round(tokens.output / runs)} out, ${(tokens.calls / runs).toFixed(1)} model calls.`,
);
if (total.falseAccepts.length > 0) process.exit(1);
