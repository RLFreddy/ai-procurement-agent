// Runs the real LLM on the sample files in data/.
//   pnpm record-fixtures      → one run; saves raw model outputs to test/fixtures/llm/ (used by tests)
//   pnpm eval                 → one run, nothing saved; exits 1 if the totals are not the golden ones
//   pnpm eval --runs 10       → repeats the run and reports how often it is right and what changed
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { type AnalysisResult, runAnalysis } from "../src/agent/run-analysis";
import { createStructuredCall, type StructuredCall } from "../src/agent/structured-call";
import { formatPen } from "../src/domain/money";

if (existsSync(".env")) process.loadEnvFile(".env");
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) {
  console.error("Falta OPENROUTER_API_KEY en .env");
  process.exit(1);
}
const runsArg = process.argv.indexOf("--runs");
const runs = runsArg > 0 ? Number(process.argv[runsArg + 1]) : 1;
const write = runs === 1 && !process.argv.includes("--no-write");
const model = process.env.AI_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1017";
const GOLDEN = "B:254880 C:202842";

const tokens = { input: 0, output: 0, calls: 0 };
const realCall = createStructuredCall({
  apiKey,
  model,
  onUsage: (_name, usage) => {
    tokens.input += usage.inputTokens ?? 0;
    tokens.output += usage.outputTokens ?? 0;
    tokens.calls++;
  },
});

type Run = { result: AnalysisResult; recorded: Record<string, unknown>; seconds: number };

async function runOnce(): Promise<Run> {
  const recorded: Record<string, unknown> = {};
  const call: StructuredCall = async (req) => {
    const output = await realCall(req);
    recorded[req.name] = output;
    return output;
  };
  const started = Date.now();
  const result = await runAnalysis({
    call,
    readData: async (file) => readFileSync(`data/${file}`, "utf8"),
  });
  return { result, recorded, seconds: (Date.now() - started) / 1000 };
}

const totalsOf = (r: AnalysisResult) =>
  r.orders.map((o) => `${o.supplier.id}:${o.totalCents}`).join(" ");

/** What each quote line looked like in one run, to see which lines change between runs. */
function lineViews(r: AnalysisResult): Map<string, string> {
  const verdicts = new Map(r.matches.map((m) => [m.lineId, `${m.requestItemId} ${m.verdict}`]));
  return new Map(
    r.lines.map((l) => [
      `${l.supplierId} ${l.sourceText.slice(0, 40)}`,
      `${l.price}/${l.packSize} ${l.baseUnit} stock ${l.stockPacks ?? "?"} → ${verdicts.get(l.lineId) ?? "unmatched"}`,
    ]),
  );
}

/** Wilson 95 % interval for k successes in n runs. */
function wilson(k: number, n: number): [number, number] {
  const z = 1.96;
  const p = k / n;
  const center = (p + (z * z) / (2 * n)) / (1 + (z * z) / n);
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / (1 + (z * z) / n);
  return [Math.max(0, center - half), Math.min(1, center + half)];
}

const results: Run[] = [];
for (let i = 1; i <= runs; i++) {
  const run = await runOnce();
  results.push(run);
  const { result } = run;
  if (runs === 1) {
    for (const l of result.lines) {
      const stock = l.stockPacks ?? "?";
      console.log(
        `${l.lineId} ${l.requestItemId ?? "-"} | ${l.packSize} ${l.baseUnit}/pack | ${l.price} | stock ${stock} | ${l.description}`,
      );
    }
    for (const m of result.matches) console.log(`${m.lineId} ${m.verdict}: ${m.reason}`);
    for (const o of result.orders)
      console.log(`Order ${o.supplier.id}: ${formatPen(o.totalCents)}`);
  }
  for (const w of result.warnings) console.log(`  warning: ${w}`);
  const totals = totalsOf(result);
  const status = totals === GOLDEN ? "OK  " : "FAIL";
  console.log(`run ${i}/${runs}: ${status} ${totals} (${run.seconds.toFixed(1)} s)`);
}

if (write) {
  for (const [name, output] of Object.entries(results[0].recorded)) {
    writeFileSync(`test/fixtures/llm/${name}.json`, `${JSON.stringify(output, null, 2)}\n`);
  }
  console.log(`Saved ${Object.keys(results[0].recorded).length} fixtures (model ${model}).`);
}

const correct = results.filter((r) => totalsOf(r.result) === GOLDEN).length;
const perRun = (n: number) => Math.round(n / runs);
console.log(
  `Tokens per run: ${perRun(tokens.input)} in, ${perRun(tokens.output)} out, ${(tokens.calls / runs).toFixed(1)} model calls.`,
);
if (runs > 1) {
  const [low, high] = wilson(correct, runs);
  const interval = `${(low * 100).toFixed(0)}–${(high * 100).toFixed(0)} %`;
  console.log(`\nCorrect: ${correct}/${runs} (95 % interval ${interval})`);
  const views = results.map((r) => lineViews(r.result));
  const keys = new Set(views.flatMap((v) => [...v.keys()]));
  for (const key of keys) {
    const seen = views.map((v) => v.get(key) ?? "(missing)");
    const distinct = [...new Set(seen)];
    if (distinct.length === 1) continue;
    console.log(`changes: ${key}`);
    for (const d of distinct) console.log(`   ${seen.filter((s) => s === d).length}× ${d}`);
  }
} else {
  console.log(
    correct === 1 ? "Totals match the golden result." : `Totals differ (expected ${GOLDEN}).`,
  );
}
process.exit(correct === runs ? 0 : 1);
