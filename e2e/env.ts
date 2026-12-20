import path from "node:path";
import { config } from "dotenv";

// Root .env (optional: CI sets the variables directly). Process env wins over the file.
config({ path: path.resolve(import.meta.dirname, "../.env"), quiet: true });

/**
 * The database the E2E suite owns. `DATABASE_URL_E2E` wins; otherwise it is `DATABASE_URL` with `_e2e`
 * appended to the database name, so the developer's `.env` needs no change.
 */
export function resolveE2eDatabaseUrl(source: NodeJS.ProcessEnv = process.env): string {
  const explicit = source.DATABASE_URL_E2E;
  if (explicit) return assertSafe(explicit, source);

  const base = source.DATABASE_URL;
  if (!base) {
    throw new Error("Set DATABASE_URL_E2E (or DATABASE_URL, from which the e2e database name is derived).");
  }
  const url = new URL(base);
  url.pathname = `${url.pathname}_e2e`;
  return assertSafe(url.toString(), source);
}

const databaseName = (url: string) => new URL(url).pathname.replace(/^\//, "");

function assertSafe(e2eUrl: string, source: NodeJS.ProcessEnv): string {
  for (const name of ["DATABASE_URL", "DATABASE_URL_TEST"] as const) {
    const other = source[name];
    if (other && (other === e2eUrl || databaseName(other) === databaseName(e2eUrl))) {
      throw new Error(`The e2e database must differ from ${name}. Refusing to run against it.`);
    }
  }
  return e2eUrl;
}
