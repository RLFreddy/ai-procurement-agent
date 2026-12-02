// `pnpm db:migrate`: create the database if needed and apply migrations, then exit.
import { existsSync } from "node:fs";
import { prepareDatabase } from "../src/db/setup";

if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/procurement";

const server = await prepareDatabase(url);
console.log("Database ready and migrated.");
await server.stop();
