import type { FastifyInstance } from "fastify";

/**
 * Registers feature modules. Each module lives in `src/modules/<name>/`
 * (routes -> controller -> service -> repository) and exports a Fastify plugin.
 * It is registered here under the `/api` prefix applied by `buildApp`, e.g.:
 *
 *   await app.register(jobsRoutes, { prefix: "/jobs" });
 */
export async function registerModules(_app: FastifyInstance): Promise<void> {
  // No modules yet.
}
