import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import { openApiDocument } from "../openapi/openapi.js";

/** Serves the static OpenAPI document: Swagger UI at /api/docs and the raw JSON at /api/docs/json. */
export default fp(
  async (app: FastifyInstance) => {
    await app.register(swagger, { mode: "static", specification: { document: openApiDocument } });
    await app.register(swaggerUi, { routePrefix: "/api/docs" });
  },
  { name: "swagger" },
);
