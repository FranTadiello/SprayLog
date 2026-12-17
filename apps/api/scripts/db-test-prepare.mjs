// Applies all migrations to the test database (DATABASE_URL_TEST).
// Usage: npm run db:test:prepare -w @spraylog/api
import { spawnSync } from "node:child_process";
import path from "node:path";
import { config } from "dotenv";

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

// Process env wins over .env in prisma.config.ts (dotenv does not override).
const result = spawnSync("npx", ["prisma", "migrate", "deploy"], {
  cwd: apiDir,
  stdio: "inherit",
  shell: true,
  env: { ...process.env, DATABASE_URL: testUrl },
});
process.exit(result.status ?? 1);
