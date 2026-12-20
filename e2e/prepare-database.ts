import { spawnSync } from "node:child_process";
import path from "node:path";
import { Client } from "pg";
import { resolveE2eDatabaseUrl } from "./env";

const apiDir = path.resolve(import.meta.dirname, "../apps/api");

/** Runs a command in apps/api against the e2e database (process env wins over .env in prisma.config.ts). */
function runInApi(args: string[], databaseUrl: string): void {
  const result = spawnSync("npx", args, {
    cwd: apiDir,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
  if (result.status !== 0) throw new Error(`"npx ${args.join(" ")}" failed with status ${result.status}.`);
}

/** CREATE DATABASE through the same credentials, connecting to the server's `postgres` database. */
async function ensureDatabase(databaseUrl: string): Promise<void> {
  const target = new URL(databaseUrl);
  const name = decodeURIComponent(target.pathname.replace(/^\//, ""));
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unsupported e2e database name "${name}".`);

  const admin = new URL(databaseUrl);
  admin.pathname = "/postgres";
  admin.search = "";
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (found.rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
}

/**
 * Prepares the dedicated e2e database: refuses to use the dev or test database, creates it if missing,
 * applies the migrations and re-seeds (the seed wipes the jobs, so every run starts from the six).
 * Returns the database URL the API must use.
 */
export async function prepareDatabase(): Promise<string> {
  const databaseUrl = resolveE2eDatabaseUrl();
  await ensureDatabase(databaseUrl);
  runInApi(["prisma", "migrate", "deploy"], databaseUrl);
  runInApi(["tsx", "prisma/seed.ts"], databaseUrl);
  return databaseUrl;
}
