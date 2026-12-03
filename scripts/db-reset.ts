// `pnpm db:reset`: deletes every analysis, order, approval and saved model answer, then recreates
// the empty tables. Local databases only. Works while `pnpm dev` runs: refresh the page after.
import { existsSync } from "node:fs";
import { prepareDatabase } from "../src/db/setup";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/procurement";

const { hostname } = new URL(url);
if (hostname !== "localhost" && hostname !== "127.0.0.1") {
  console.error(`Refusing to reset a database that is not local (${hostname}).`);
  process.exitCode = 1;
} else {
  const server = await prepareDatabase(url, { fresh: true });
  await server.stop();
  console.log("Database reset: no analyses, orders, approvals or cached model answers.");
}
