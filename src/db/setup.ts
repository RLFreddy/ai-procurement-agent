// Local Postgres lifecycle for dev and tests. Used by scripts/dev.ts and the Vitest global setup,
// never by app code.
import { existsSync } from "node:fs";
import { Socket } from "node:net";
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";

const DATA_DIR = path.resolve(".pgdata");
const MIGRATIONS_DIR = path.resolve("drizzle");

function isPortOpen(host: string, port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new Socket();
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(1000);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
    socket.connect(port, host);
  });
}

/** Same server and credentials, `postgres` maintenance database. */
function adminUrl(url: string): string {
  const u = new URL(url);
  u.pathname = "/postgres";
  return u.toString();
}

async function canLogin(url: string): Promise<boolean> {
  const client = new pg.Client({ connectionString: adminUrl(url) });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * Makes sure a Postgres answers at `url`. If nothing listens on its port, starts an embedded
 * Postgres (data in .pgdata/) that lives as long as this process. Returns how to stop it.
 */
export async function ensurePostgres(
  url: string,
): Promise<{ started: boolean; stop: () => Promise<void> }> {
  const u = new URL(url);
  const host = u.hostname;
  const port = Number(u.port || 5432);

  if (await isPortOpen(host, port)) {
    if (await canLogin(url)) return { started: false, stop: async () => {} };
    throw new Error(
      `Port ${port} is in use, but Postgres there does not accept the DATABASE_URL credentials. ` +
        "Stop that process or point DATABASE_URL to a reachable Postgres.",
    );
  }
  if (host !== "localhost" && host !== "127.0.0.1") {
    throw new Error(`Cannot reach Postgres at ${host}:${port}. Check DATABASE_URL.`);
  }

  const server = new EmbeddedPostgres({
    databaseDir: DATA_DIR,
    port,
    user: decodeURIComponent(u.username || "postgres"),
    password: decodeURIComponent(u.password || "postgres"),
    persistent: true,
    onLog: () => {},
  });
  if (!existsSync(path.join(DATA_DIR, "PG_VERSION"))) await server.initialise();
  await server.start();
  return { started: true, stop: () => server.stop() };
}

/** Creates the database named in `url` if it does not exist (optionally dropping it first). */
export async function ensureDatabase(
  url: string,
  options: { fresh?: boolean } = {},
): Promise<void> {
  const name = decodeURIComponent(new URL(url).pathname.slice(1));
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Invalid database name: ${name}`);
  const client = new pg.Client({ connectionString: adminUrl(url) });
  await client.connect();
  try {
    if (options.fresh) await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (found.rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

export async function runMigrations(url: string): Promise<void> {
  const pool = new pg.Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle({ client: pool }), { migrationsFolder: MIGRATIONS_DIR });
  } finally {
    await pool.end();
  }
}

/** Postgres up, database present, migrations applied. */
export async function prepareDatabase(url: string, options: { fresh?: boolean } = {}) {
  const server = await ensurePostgres(url);
  await ensureDatabase(url, options);
  await runMigrations(url);
  return server;
}
