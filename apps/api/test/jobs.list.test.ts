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

type Dto = {
  id: number;
  status: string;
  scheduledDate: string;
  windMph: number | null;
  highWind: boolean;
  canComplete: boolean;
  alert: string | null;
  totalGal: number;
  tankLoads: number;
  [k: string]: unknown;
};

describe("GET /api/jobs", () => {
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

  const get = (url = "/api/jobs") => app.inject({ method: "GET", url });
  const list = async (url?: string): Promise<Dto[]> => (await get(url)).json();

  describe("empty and unfiltered", () => {
    it("returns 200 and [] when there are no jobs", async () => {
      const res = await get();
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });

    it("responds with a JSON content type", async () => {
      await createJob(app.prisma);
      const res = await get();
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
    });

    it("returns jobs of every status when unfiltered", async () => {
      await createJob(app.prisma, { status: "PLANNED" });
      await createJob(app.prisma, { status: "IN_PROGRESS" });
      await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const jobs = await list();
      expect(jobs).toHaveLength(3);
      expect(new Set(jobs.map((j) => j.status))).toEqual(
        new Set(["PLANNED", "IN_PROGRESS", "COMPLETED"]),
      );
    });

    it("returns each item with exactly the DTO keys and computed fields", async () => {
      await createJob(app.prisma, {
        fieldName: "East 80",
        productName: "Fungicide",
        pilotName: "Sam",
        cropName: "Wheat",
        droneCode: "T25",
        applicationRate: 2.5,
        areaAcres: 12,
        windMph: 12,
        scheduledDate: new Date("2026-12-22"),
      });
      const [job] = await list();
      expect(Object.keys(job!).sort()).toEqual(EXPECTED_KEYS);
      expect(job).toMatchObject({
        fieldName: "East 80",
        crop: "Wheat",
        productName: "Fungicide",
        pilotName: "Sam",
        droneModel: { code: "T25", name: "Agras T25", tankGal: 5.3 },
        applicationRate: 2.5,
        areaAcres: 12,
        scheduledDate: "2026-12-22",
        windMph: 12,
        status: "PLANNED",
        totalGal: 30,
        tankLoads: 6,
        highWind: true,
        canComplete: true,
        alert: "High wind, drift risk",
      });
      expect(job!.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
      expect(job!.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    });

    it("computes totals per job according to its own drone and area", async () => {
      await createJob(app.prisma, { droneCode: "T50", areaAcres: 100, applicationRate: 2.5 });
      await createJob(app.prisma, { droneCode: "T25", areaAcres: 10, applicationRate: 3 });
      const jobs = await list();
      const t50 = jobs.find((j) => j.areaAcres === 100)!;
      const t25 = jobs.find((j) => j.areaAcres === 10)!;
      expect([t50.totalGal, t50.tankLoads]).toEqual([250, 24]);
      expect([t25.totalGal, t25.tankLoads]).toEqual([30, 6]);
    });
  });

  describe("wind data", () => {
    it("flags wind 10 as high wind with the alert and still completable", async () => {
      await createJob(app.prisma, { windMph: 10 });
      const [job] = await list();
      expect(job).toMatchObject({
        windMph: 10,
        highWind: true,
        canComplete: true,
        alert: "High wind, drift risk",
      });
    });

    it("does not flag wind 9.99", async () => {
      await createJob(app.prisma, { windMph: 9.99 });
      const [job] = await list();
      expect(job).toMatchObject({ highWind: false, canComplete: true, alert: null });
    });

    it("blocks completion at wind 15 but keeps the alert", async () => {
      await createJob(app.prisma, { windMph: 15 });
      const [job] = await list();
      expect(job).toMatchObject({ highWind: true, canComplete: false });
      expect(job!.alert).toBe("High wind, drift risk");
    });

    it("treats null wind as no alert and not completable", async () => {
      await createJob(app.prisma, { windMph: null });
      const [job] = await list();
      expect(job).toMatchObject({ windMph: null, highWind: false, canComplete: false, alert: null });
    });

    it("shows alerts for several jobs in the same list", async () => {
      await createJob(app.prisma, { windMph: 3, scheduledDate: new Date("2026-12-01") });
      await createJob(app.prisma, { windMph: 11, scheduledDate: new Date("2026-12-02") });
      const jobs = await list();
      expect(jobs.map((j) => j.alert)).toEqual(["High wind, drift risk", null]);
    });

    it("returns scheduledDate as a YYYY-MM-DD string", async () => {
      await createJob(app.prisma, { scheduledDate: new Date("2026-01-05") });
      await createJob(app.prisma, { scheduledDate: new Date("2027-02-28") });
      const jobs = await list();
      for (const j of jobs) expect(j.scheduledDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(jobs.map((j) => j.scheduledDate)).toEqual(["2027-02-28", "2026-01-05"]);
    });
  });

  describe("filter by status", () => {
    beforeEach(async () => {
      for (let i = 0; i < 2; i++) await createJob(app.prisma, { status: "PLANNED" });
      for (let i = 0; i < 3; i++) await createJob(app.prisma, { status: "IN_PROGRESS" });
      await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
    });

    it.each([
      ["PLANNED", 2],
      ["IN_PROGRESS", 3],
      ["COMPLETED", 1],
    ])("?status=%s returns only that status (%i jobs)", async (status, count) => {
      const res = await get(`/api/jobs?status=${status}`);
      expect(res.statusCode).toBe(200);
      const jobs = res.json() as Dto[];
      expect(jobs).toHaveLength(count);
      expect(jobs.every((j) => j.status === status)).toBe(true);
    });

    it("unfiltered count equals the sum of the filtered counts", async () => {
      expect(await list()).toHaveLength(6);
    });

    it("returns [] for a status with no jobs", async () => {
      await app.prisma.sprayJob.deleteMany({ where: { status: "COMPLETED" } });
      const res = await get("/api/jobs?status=COMPLETED");
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });
  });

  describe("ordering", () => {
    it("orders by scheduledDate descending", async () => {
      const a = await createJob(app.prisma, { scheduledDate: new Date("2026-12-10") });
      const b = await createJob(app.prisma, { scheduledDate: new Date("2026-12-30") });
      const c = await createJob(app.prisma, { scheduledDate: new Date("2026-12-20") });
      expect((await list()).map((j) => j.id)).toEqual([b.id, c.id, a.id]);
    });

    it("breaks ties on the same date by id descending", async () => {
      const first = await createJob(app.prisma, { scheduledDate: new Date("2026-12-22") });
      const second = await createJob(app.prisma, { scheduledDate: new Date("2026-12-22") });
      const third = await createJob(app.prisma, { scheduledDate: new Date("2026-12-22") });
      expect((await list()).map((j) => j.id)).toEqual([third.id, second.id, first.id]);
    });

    it("orders across month and year boundaries", async () => {
      const dec31 = await createJob(app.prisma, { scheduledDate: new Date("2026-12-31") });
      const jan01 = await createJob(app.prisma, { scheduledDate: new Date("2027-01-01") });
      const nov30 = await createJob(app.prisma, { scheduledDate: new Date("2026-11-30") });
      const dec01 = await createJob(app.prisma, { scheduledDate: new Date("2026-12-01") });
      expect((await list()).map((j) => j.id)).toEqual([jan01.id, dec31.id, dec01.id, nov30.id]);
    });

    it("applies the same ordering with and without a filter", async () => {
      const p1 = await createJob(app.prisma, { status: "PLANNED", scheduledDate: new Date("2026-12-05") });
      await createJob(app.prisma, { status: "IN_PROGRESS", scheduledDate: new Date("2026-12-25") });
      const p2 = await createJob(app.prisma, { status: "PLANNED", scheduledDate: new Date("2027-01-02") });
      const p3 = await createJob(app.prisma, { status: "PLANNED", scheduledDate: new Date("2026-12-05") });
      const filtered = (await list("/api/jobs?status=PLANNED")).map((j) => j.id);
      expect(filtered).toEqual([p2.id, p3.id, p1.id]);
      const all = (await list()).map((j) => j.id);
      expect(all.filter((id) => filtered.includes(id))).toEqual(filtered);
    });
  });

  describe("invalid query", () => {
    it.each([
      ["DONE", "?status=DONE"],
      ["lowercase", "?status=planned"],
      ["empty", "?status="],
      ["comma separated", "?status=PLANNED,COMPLETED"],
    ])("rejects %s status with 422 on field status", async (_label, qs) => {
      await createJob(app.prisma);
      const res = await get(`/api/jobs${qs}`);
      expect(res.statusCode).toBe(422);
      const body = res.json();
      expect(body.error.code).toBe("VALIDATION_ERROR");
      expect(body.error.details.map((d: { field: string }) => d.field)).toContain("status");
    });

    it("documents repeated status param behavior (array fails the enum -> 422)", async () => {
      const res = await get("/api/jobs?status=PLANNED&status=COMPLETED");
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
    });

    it("ignores unknown query keys", async () => {
      await createJob(app.prisma, { status: "PLANNED" });
      await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const res = await get("/api/jobs?foo=bar");
      expect(res.statusCode).toBe(200);
      expect(res.json()).toHaveLength(2);
    });

    it("still filters when an unknown key accompanies a valid status", async () => {
      await createJob(app.prisma, { status: "PLANNED" });
      await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const jobs = await list("/api/jobs?status=PLANNED&foo=bar");
      expect(jobs).toHaveLength(1);
      expect(jobs[0]!.status).toBe("PLANNED");
    });
  });

  describe("side effects and end to end", () => {
    it("is read-only: row count and updatedAt do not change", async () => {
      await createJob(app.prisma);
      await createJob(app.prisma, { status: "IN_PROGRESS" });
      const before = await app.prisma.sprayJob.findMany({ orderBy: { id: "asc" } });
      await get();
      await get("/api/jobs?status=PLANNED");
      const after = await app.prisma.sprayJob.findMany({ orderBy: { id: "asc" } });
      expect(after).toEqual(before);
    });

    it("lists a job created through POST /api/jobs", async () => {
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
      const res = await get();
      expect(res.statusCode).toBe(200);
      expect(res.headers["content-type"]).toMatch(/application\/json/);
      expect(res.json()).toEqual([created.json()]);
    });
  });
});
