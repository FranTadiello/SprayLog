/**
 * Safety net: the suite truncates tables, so it must never run against the
 * development database. Abort before any test starts if the config is unsafe.
 */
export default function setup(): void {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) {
    throw new Error(
      "DATABASE_URL_TEST is not set. Add it to the root .env (see .env.example) and run `npm run db:test:prepare -w @spraylog/api`.",
    );
  }
  if (testUrl === process.env.DATABASE_URL) {
    throw new Error(
      "DATABASE_URL_TEST must differ from DATABASE_URL. Refusing to run tests against the development database.",
    );
  }
}
