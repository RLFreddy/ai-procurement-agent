import "server-only";
import { env } from "@/env";
import { createDb, type Db } from "./connection";

const globalForDb = globalThis as unknown as { procurementDb?: Db };

/** One pool per server process (reused across Next.js hot reloads). */
export const db: Db = globalForDb.procurementDb ?? createDb(env.DATABASE_URL).db;
globalForDb.procurementDb = db;
