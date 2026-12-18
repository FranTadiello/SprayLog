import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";

const EXPECTED_KEYS = [
  "alert",
  "applicationRate",
  "areaAcres",
  "canComplete",
  "createdAt",
  "crop",
  "droneModel",
  "fieldName",
  "highWind",
  "id",
  "pilotName",
  "productName",
  "scheduledDate",
  "status",
  "tankLoads",
  "totalGal",
  "updatedAt",
  "windMph",
];

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const ID_MESSAGE = "id must be a positive integer between 1 and 2147483647.";

describe("GET /api/jobs/:id", () => {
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

  const get = (id: number | string) => app.inject({ method: "GET", url: `/api/jobs/${id}` });
  type Overrides = Parameters<typeof createJob>[1];
  const detail = async (overrides: Overrides = {}) => {
    const job = await createJob(app.prisma, overrides);
    const res = await get(job.id);
    expect(res.statusCode).toBe(200);
    return res.json();
  };

  describe("existing job", () => {
    it("returns 200, JSON content type and exactly the DTO keys", async () => {
      const job = await createJob(app.prisma);
      const res = await get(job.id);
      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
      expect(Object.keys(res.json()).sort()).toEqual(EXPECTED_KEYS);
    });

    it("returns every stored field", async () => {
      const job = await createJob(app.prisma, {
        fieldName: "North 40",
        productName: "Glyphosate",
        pilotName: "Jane Doe",
        applicationRate: 2.5,
        areaAcres: 100,
        scheduledDate: new Date("2026-12-22"),
        windMph: 7.5,
        status: "IN_PROGRESS",
        cropName: "Wheat",
        droneCode: "T25",
      });
      const body = (await get(job.id)).json();
      expect(body).toMatchObject({
        id: job.id,
        fieldName: "North 40",
        crop: "Wheat",
        productName: "Glyphosate",
        pilotName: "Jane Doe",
        droneModel: { code: "T25", name: "Agras T25", tankGal: 5.3 },
        applicationRate: 2.5,
        areaAcres: 100,
        scheduledDate: "2026-12-22",
        windMph: 7.5,
        status: "IN_PROGRESS",
      });
      expect(Object.keys(body.droneModel).sort()).toEqual(["code", "name", "tankGal"]);
      expect(typeof body.crop).toBe("string");
    });

    it("returns createdAt/updatedAt as ISO strings", async () => {
      const body = await detail();
      expect(body.createdAt).toMatch(ISO);
      expect(body.updatedAt).toMatch(ISO);
    });

    it("returns only the requested job when several exist", async () => {
      await createJob(app.prisma, { fieldName: "Field A" });
      const b = await createJob(app.prisma, { fieldName: "Field B" });
      await createJob(app.prisma, { fieldName: "Field C" });
      expect((await get(b.id)).json().fieldName).toBe("Field B");
    });
  });

  describe("consistency with list and create", () => {
    it("deep-equals the matching item of GET /api/jobs", async () => {
      await createJob(app.prisma, { windMph: 12, droneCode: "T25" });
      const target = await createJob(app.prisma, { windMph: null, cropName: "Soybeans" });
      const list = (await app.inject({ method: "GET", url: "/api/jobs" })).json();
      const item = list.find((j: { id: number }) => j.id === target.id);
      expect(item).toBeDefined();
      expect((await get(target.id)).json()).toEqual(item);
    });

    it("equals the body returned by POST /api/jobs", async () => {
      const created = await app.inject({
        method: "POST",
        url: "/api/jobs",
        payload: {
          fieldName: "North 40",
          crop: "Corn",
          productName: "Glyphosate",
          pilotName: "Jane Doe",
          droneModel: "T50",
          applicationRate: 2.5,
          areaAcres: 100,
          scheduledDate: "2026-12-22",
          windMph: 5,
        },
      });
      expect(created.statusCode).toBe(201);
      const createdBody = created.json();
      expect((await get(createdBody.id)).json()).toEqual(createdBody);
    });
  });

  describe("calculations and alert at the boundaries", () => {
    it.each([
      [null, false, false, null],
      [0, false, true, null],
      [9.99, false, true, null],
      [10, true, true, "High wind, drift risk"],
      [14.99, true, true, "High wind, drift risk"],
      [15, true, false, "High wind, drift risk"],
    ])("wind %s -> highWind %s, canComplete %s, alert %s", async (windMph, highWind, canComplete, alert) => {
      const body = await detail({ windMph });
      expect(body.windMph).toBe(windMph);
      expect(body.highWind).toBe(highWind);
      expect(body.canComplete).toBe(
        windMph === null ? false : canComplete,
      );
      expect(body.alert).toBe(alert);
    });

    it.each([
      ["T25", 2.5, 100, 250, 48],
      ["T50", 2.1, 10, 21, 2],
      ["T50", 2.101, 10, 21.01, 3],
      ["T50", 3, 85.5, 256.5, 25],
      ["T40", 1, 10.5, 10.5, 1],
    ])("%s rate %s x area %s -> %s gal, %s loads", async (droneCode, rate, area, gal, loads) => {
      const body = await detail({ droneCode, applicationRate: rate, areaAcres: area });
      expect(body.totalGal).toBe(gal);
      expect(body.tankLoads).toBe(loads);
    });
  });

  describe("statuses", () => {
    it.each(["PLANNED", "IN_PROGRESS", "COMPLETED"] as const)("returns status %s", async (status) => {
      const body = await detail({ status, windMph: 5 });
      expect(body.status).toBe(status);
    });
  });

  describe("404 NOT_FOUND", () => {
    it("returns the standard error for a valid unknown id", async () => {
      const res = await get(999999);
      expect(res.statusCode).toBe(404);
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
      expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Job 999999 not found." } });
    });

    it("returns 404 (not 500) for the maximum Int id", async () => {
      const res = await get(2147483647);
      expect(res.statusCode).toBe(404);
      expect(res.json().error.message).toBe("Job 2147483647 not found.");
    });

    it("returns 404 for an id whose row was deleted", async () => {
      const job = await createJob(app.prisma);
      expect((await get(job.id)).statusCode).toBe(200);
      await app.prisma.sprayJob.delete({ where: { id: job.id } });
      const res = await get(job.id);
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
    });

    it("does not leak internals", async () => {
      const res = await get(424242);
      const text = res.body;
      expect(text).not.toMatch(/prisma|stack|at .*\(|select|postgres|sql/i);
      expect(Object.keys(res.json())).toEqual(["error"]);
      expect(Object.keys(res.json().error).sort()).toEqual(["code", "message"]);
    });
  });

  describe("422 VALIDATION_ERROR", () => {
    it.each([
      "abc",
      "0",
      "-1",
      "+1",
      "1.5",
      "1e3",
      "01",
      "%201",
      "2147483648",
      "99999999999",
      "00",
      "0x10",
    ])("rejects id %j", async (id) => {
      const res = await get(id);
      expect(res.statusCode).toBe(422);
      expect(res.json()).toEqual({
        error: {
          code: "VALIDATION_ERROR",
          message: "Validation failed.",
          details: [{ field: "id", message: ID_MESSAGE }],
        },
      });
    });

    it("does not touch the database for an invalid id", async () => {
      await createJob(app.prisma);
      expect((await get("abc")).statusCode).toBe(422);
      expect(await app.prisma.sprayJob.count()).toBe(1);
    });
  });

  describe("read-only", () => {
    it("two GETs leave the row unchanged", async () => {
      const job = await createJob(app.prisma, { windMph: 3 });
      const before = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: job.id } });
      const first = (await get(job.id)).json();
      const second = (await get(job.id)).json();
      const after = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: job.id } });
      expect(second).toEqual(first);
      expect(after.updatedAt).toEqual(before.updatedAt);
      expect(after).toEqual(before);
      expect(await app.prisma.sprayJob.count()).toBe(1);
    });
  });

  // These document CURRENT behavior: later slices (status update, delete…) will add routes
  // and must replace these expectations.
  describe("documents behavior: methods without a route yet", () => {
    it.each(["POST", "PUT", "PATCH", "DELETE"] as const)(
      "documents behavior: %s /api/jobs/:id currently returns 404 NOT_FOUND (no route)",
      async (method) => {
        const job = await createJob(app.prisma);
        const res = await app.inject({ method, url: `/api/jobs/${job.id}`, payload: {} });
        expect(res.statusCode).toBe(404);
        expect(res.json().error.code).toBe("NOT_FOUND");
        expect(res.json().error.message).toBe(`Route ${method} /api/jobs/${job.id} not found.`);
        expect(await app.prisma.sprayJob.count()).toBe(1);
      },
    );
  });
});
