import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, resetDatabase, seedReferenceData } from "./helpers/index.js";

describe("/api/crops", () => {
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

  describe("GET /api/crops", () => {
    it("returns 200 with the 5 seeded crops in id order", async () => {
      const res = await app.inject({ method: "GET", url: "/api/crops" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([
        { id: 1, name: "Corn" },
        { id: 2, name: "Soybeans" },
        { id: 3, name: "Wheat" },
        { id: 4, name: "Pasture" },
        { id: 5, name: "Other" },
      ]);
    });

    it("returns a plain array whose items have exactly the keys id and name", async () => {
      const body = (await app.inject({ method: "GET", url: "/api/crops" })).json();
      expect(Array.isArray(body)).toBe(true);
      expect(body).toHaveLength(5);
      for (const item of body) {
        expect(Object.keys(item).sort()).toEqual(["id", "name"]);
      }
    });

    it("returns 200 and [] when the table is empty", async () => {
      await resetDatabase(app.prisma);
      const res = await app.inject({ method: "GET", url: "/api/crops" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });

    it("responds with a JSON content-type", async () => {
      const res = await app.inject({ method: "GET", url: "/api/crops" });
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
    });
  });

  describe("unsupported routes", () => {
    it("returns 404 NOT_FOUND in the standard error shape for GET /api/crops/1", async () => {
      const res = await app.inject({ method: "GET", url: "/api/crops/1" });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({
        error: { code: "NOT_FOUND", message: "Route GET /api/crops/1 not found." },
      });
    });

    it("returns 405 with Allow for POST /api/crops (the list is read only)", async () => {
      const res = await app.inject({ method: "POST", url: "/api/crops", payload: { name: "Rice" } });
      expect(res.statusCode).toBe(405);
      expect(res.headers.allow).toBe("GET, HEAD");
      expect(res.json().error.code).toBe("METHOD_NOT_ALLOWED");
    });
  });
});
