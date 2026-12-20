import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, resetDatabase, seedReferenceData } from "./helpers/index.js";

describe("/api/drone-models", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await seedReferenceData(app.prisma);
  });

  describe("GET /api/drone-models", () => {
    it("returns 200 with the 3 seeded drones in id order with exact fields", async () => {
      const res = await app.inject({ method: "GET", url: "/api/drone-models" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([
        { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 },
        { id: 2, code: "T40", name: "Agras T40", tankGal: 10.5 },
        { id: 3, code: "T25", name: "Agras T25", tankGal: 5.3 },
      ]);
    });

    it("returns tankGal as a JSON number", async () => {
      const body = (await app.inject({ method: "GET", url: "/api/drone-models" })).json();
      expect(body.map((d: { tankGal: unknown }) => d.tankGal)).toEqual([10.5, 10.5, 5.3]);
      for (const d of body) expect(typeof d.tankGal).toBe("number");
    });

    it("returns a plain array whose items have exactly the expected keys", async () => {
      const body = (await app.inject({ method: "GET", url: "/api/drone-models" })).json();
      expect(Array.isArray(body)).toBe(true);
      expect(body).toHaveLength(3);
      for (const item of body) {
        expect(Object.keys(item).sort()).toEqual(["code", "id", "name", "tankGal"]);
      }
    });

    it("returns 200 and [] when the table is empty", async () => {
      await resetDatabase(app.prisma);
      const res = await app.inject({ method: "GET", url: "/api/drone-models" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });

    it("responds with a JSON content-type", async () => {
      const res = await app.inject({ method: "GET", url: "/api/drone-models" });
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
    });
  });

  describe("unsupported routes", () => {
    it("returns 404 NOT_FOUND in the standard error shape for GET /api/drone-models/1", async () => {
      const res = await app.inject({ method: "GET", url: "/api/drone-models/1" });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({
        error: { code: "NOT_FOUND", message: "Route GET /api/drone-models/1 not found." },
      });
    });

    it("returns 405 with Allow for POST /api/drone-models (the list is read only)", async () => {
      const res = await app.inject({
        method: "POST",
        url: "/api/drone-models",
        payload: { code: "X1", name: "X", tankGal: 1 },
      });
      expect(res.statusCode).toBe(405);
      expect(res.headers.allow).toBe("GET, HEAD");
      expect(res.json().error.code).toBe("METHOD_NOT_ALLOWED");
    });
  });
});
