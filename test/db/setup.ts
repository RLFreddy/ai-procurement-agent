// Vitest global setup: a fresh, migrated test database on the local (or CI) Postgres.
import { prepareDatabase } from "@/db/setup";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://postgres:postgres@localhost:5433/procurement_test";

export default async function setup() {
  const server = await prepareDatabase(TEST_DATABASE_URL, { fresh: true });
  return () => server.stop();
}
