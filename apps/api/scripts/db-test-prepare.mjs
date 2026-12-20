// Creates the test database (DATABASE_URL_TEST) if it is missing and applies all migrations to it.
// Usage: npm run db:test:prepare -w @spraylog/api
import { spawnSync } from "node:child_process";
import path from "node:path";
import { config } from "dotenv";
import pg from "pg";

const apiDir = path.resolve(import.meta.dirname, "..");
config({ path: path.resolve(apiDir, "../../.env"), quiet: true });

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) {
  console.error("DATABASE_URL_TEST is not set. Add it to the root .env (see .env.example).");
  process.exit(1);
}
if (testUrl === process.env.DATABASE_URL) {
  console.error("DATABASE_URL_TEST must differ from DATABASE_URL. Refusing to touch the dev database.");
  process.exit(1);
}

// CREATE DATABASE through the same credentials, connecting to the server's `postgres` database.
const name = decodeURIComponent(new URL(testUrl).pathname.replace(/^\//, ""));
if (!/^[A-Za-z0-9_]+$/.test(name)) {
  console.error(`Unsupported test database name "${name}". Use letters, numbers and underscores.`);
  process.exit(1);
}
const admin = new URL(testUrl);
admin.pathname = "/postgres";
admin.search = "";
const client = new pg.Client({ connectionString: admin.toString() });
await client.connect();
try {
  const found = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (found.rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
} finally {
  await client.end();
}

// Process env wins over .env in prisma.config.ts (dotenv does not override).
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  cwd: apiDir,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: testUrl },
});
process.exit(result.status ?? 1);
