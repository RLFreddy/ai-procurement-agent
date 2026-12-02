// `pnpm seed:demo`: saves one analysis built from the recorded model answers in
// test/fixtures/llm/, so the app can be explored without an API key. The run is labeled
// "recorded-fixtures" in the UI. Postgres must be reachable (run `pnpm dev` in another terminal).
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { PROMPT_VERSION } from "../src/agent/prompts";
import { runAnalysis } from "../src/agent/run-analysis";
import type { StructuredCall } from "../src/agent/structured-call";
import { createDb } from "../src/db/connection";
import { saveRun } from "../src/db/queries";
import { prepareDatabase } from "../src/db/setup";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/procurement";

const recordedCall: StructuredCall = async ({ name, schema }) =>
  schema.parse(JSON.parse(readFileSync(`test/fixtures/llm/${name}.json`, "utf8")));

const server = await prepareDatabase(url);
const { db, close } = createDb(url);
try {
  const { inputHash, orders, ...result } = await runAnalysis({
    call: recordedCall,
    listData: async () => readdirSync("data"),
    readData: async (file) => readFileSync(`data/${file}`, "utf8"),
  });
  await saveRun(
    db,
    {
      inputHash,
      model: "recorded-fixtures",
      promptVersion: PROMPT_VERSION,
      status: "completed",
      result,
    },
    orders,
  );
  console.log(`Demo run saved with ${orders.length} draft orders.`);
} finally {
  await close();
  await server.stop();
}
