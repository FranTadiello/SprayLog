import type { FastifyInstance } from "fastify";
import droneModelsRoutes from "./drone-models/drone-models.routes.js";

/**
 * Registers feature modules. Each module lives in `src/modules/<name>/`
 * (routes -> controller -> service -> repository) and exports a Fastify plugin.
 * It is registered here under the `/api` prefix applied by `buildApp`.
 */
export async function registerModules(app: FastifyInstance): Promise<void> {
  await app.register(droneModelsRoutes, { prefix: "/drone-models" });
}
