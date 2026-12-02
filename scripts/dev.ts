// `pnpm dev`: make sure Postgres is up and migrated, then run `next dev`.
// An embedded Postgres started here lives exactly as long as this process.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { prepareDatabase } from "../src/db/setup";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/procurement";

let server: Awaited<ReturnType<typeof prepareDatabase>>;
try {
  server = await prepareDatabase(url);
  console.log(server.started ? "Started local Postgres (.pgdata/)" : "Using running Postgres");
} catch (error) {
  console.error(`Could not prepare the database: ${(error as Error).message}`);
  process.exit(1);
}

const next = spawn("next", ["dev", ...process.argv.slice(2)], { stdio: "inherit", shell: false });
const shutdown = async (code: number) => {
  await server.stop().catch(() => {});
  process.exit(code);
};
process.on("SIGINT", () => next.kill("SIGINT"));
process.on("SIGTERM", () => next.kill("SIGTERM"));
next.on("exit", (code) => shutdown(code ?? 0));
