// Runs the real LLM on the sample files in data/.
//   pnpm record-fixtures   → saves raw model outputs to test/fixtures/llm/ (used by the tests)
//   pnpm eval              → same calls, nothing saved; exits 1 if the totals are not the golden ones
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { extractQuote } from "../src/agent/extract-quote";
import { matchProducts } from "../src/agent/match-products";
import { createStructuredCall, type StructuredCall } from "../src/agent/structured-call";
import { formatPen } from "../src/domain/money";
import { parseRequest, parseSuppliers } from "../src/domain/parse-inputs";
import { planPurchase } from "../src/domain/plan-purchase";

if (existsSync(".env")) process.loadEnvFile(".env");
const apiKey = process.env.OPENROUTER_API_KEY?.trim();
if (!apiKey) {
  console.error("Falta OPENROUTER_API_KEY en .env");
  process.exit(1);
}
const write = !process.argv.includes("--no-write");
const model = process.env.AI_MODEL?.trim() || "deepseek/deepseek-v4.1-flash-1017";
const data = (file: string) => readFileSync(`data/${file}`, "utf8");

const realCall = createStructuredCall({ apiKey, model });
const recorded: Record<string, unknown> = {};
const call: StructuredCall = async (req) => {
  const output = await realCall(req);
  recorded[req.name] = output;
  return output;
};

const request = parseRequest(data("solicitud_compra.csv"));
const suppliers = parseSuppliers(data("proveedores.csv"));
const files = {
  A: "cotizacion_proveedor_A.csv",
  B: "cotizacion_proveedor_B.csv",
  C: "cotizacion_proveedor_C.txt",
} as const;

const extracted = await Promise.all(
  (["A", "B", "C"] as const).map((supplierId) =>
    extractQuote(call, { supplierId, rawText: data(files[supplierId]), request }),
  ),
);
const lines = extracted.flatMap((e) => e.lines);
const matches = await matchProducts(call, { request, lines });
const result = planPurchase({ request, suppliers, lines, matches });

for (const w of extracted.flatMap((e) => e.warnings)) console.log(`warning: ${w}`);
for (const m of matches) console.log(`${m.lineId} ${m.verdict}: ${m.reason}`);
for (const o of result.orders) console.log(`Order ${o.supplier.id}: ${formatPen(o.totalCents)}`);

if (write) {
  for (const [name, output] of Object.entries(recorded)) {
    writeFileSync(`test/fixtures/llm/${name}.json`, `${JSON.stringify(output, null, 2)}\n`);
  }
  console.log(
    `Saved ${Object.keys(recorded).length} fixtures to test/fixtures/llm/ (model ${model}).`,
  );
}

const totals = result.orders.map((o) => `${o.supplier.id}:${o.totalCents}`).join(" ");
const golden = "B:254880 C:202842";
console.log(
  totals === golden
    ? "Totals match the golden result."
    : `Totals differ: ${totals} (expected ${golden})`,
);
process.exit(totals === golden ? 0 : 1);
