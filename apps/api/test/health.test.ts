import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { buildTestApp } from "./helpers/index.js";

describe("GET /api/health", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });

  it("returns 200 with status ok and database up", async () => {
    const res = await app.inject({ method: "GET", url: "/api/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok", database: "up" });
  });

  it("returns 503 with status error and database down when the database is unreachable", async () => {
    // Port 1 is never a Postgres server: the connection is refused immediately.
    const broken = await buildApp({
      config: { DATABASE_URL: "postgresql://nobody:nopass@127.0.0.1:1/none?connect_timeout=2" },
      logger: false,
    });
    try {
      await broken.ready();
      const res = await broken.inject({ method: "GET", url: "/api/health" });
      expect(res.statusCode).toBe(503);
      expect(res.json()).toEqual({ status: "error", database: "down" });
    } finally {
      await broken.close();
    }
  });
});
