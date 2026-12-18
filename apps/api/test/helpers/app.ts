import type { FastifyInstance } from "fastify";
import { buildApp } from "../../src/app.js";

export function testDatabaseUrl(): string {
  const url = process.env.DATABASE_URL_TEST;
  if (!url) throw new Error("DATABASE_URL_TEST is not set.");
  return url;
}

/**
 * Builds the app against the TEST database and waits until it is ready.
 * `configure` runs before `ready()`, so tests can register throwaway routes.
 */
export async function buildTestApp(
  configure?: (app: FastifyInstance) => void | Promise<void>,
): Promise<FastifyInstance> {
  const app = await buildApp({ config: { DATABASE_URL: testDatabaseUrl() }, logger: false });
  await configure?.(app);
  await app.ready();
  return app;
}
