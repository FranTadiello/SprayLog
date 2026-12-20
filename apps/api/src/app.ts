import Fastify, { type FastifyInstance } from "fastify";
import { loadEnv, type Env } from "./config/env.js";
import { registerModules } from "./modules/index.js";
import errorHandler from "./plugins/error-handler.js";
import jsonBody from "./plugins/json-body.js";
import prismaPlugin from "./plugins/prisma.js";
import swaggerPlugin from "./plugins/swagger.js";

export interface BuildAppOptions {
  /** Overrides applied on top of the validated environment (e.g. DATABASE_URL_TEST in tests). */
  config?: Partial<Env>;
  /** Force logging on/off. Defaults to off when NODE_ENV is "test". */
  logger?: boolean;
}

export async function buildApp(opts: BuildAppOptions = {}): Promise<FastifyInstance> {
  const env = loadEnv({ ...process.env, ...opts.config });

  const app = Fastify({ logger: opts.logger ?? env.NODE_ENV !== "test" });

  await app.register(errorHandler);
  await app.register(jsonBody);
  await app.register(prismaPlugin, { databaseUrl: env.DATABASE_URL });
  await app.register(swaggerPlugin);

  await app.register(
    async (api) => {
      api.get("/health", async (_req, reply) => {
        try {
          await app.prisma.$queryRaw`SELECT 1`;
          return { status: "ok", database: "up" };
        } catch (err) {
          app.log.error({ err }, "Health check: database unreachable");
          return reply.code(503).send({ status: "error", database: "down" });
        }
      });
      await registerModules(api);
    },
    { prefix: "/api" },
  );

  return app;
}
