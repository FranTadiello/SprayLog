import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";

type Res = Awaited<ReturnType<FastifyInstance["inject"]>>;

const EXPECTED_KEYS = [
  "alert",
  "applicationRate",
  "areaAcres",
  "canAdvance",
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
const STATUS_MESSAGE = "Status cannot be set here; the next step is chosen by the server.";
const NUMBER_MESSAGE = "Wind speed must be a number.";
const NEGATIVE_MESSAGE = "Wind speed cannot be negative.";
const HIGH_WIND_ALERT = "High wind, drift risk";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe("POST /api/jobs/:id/advance", () => {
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

  /** No content-type and no payload when `payload` is undefined. */
  const advance = (id: number | string, payload?: unknown) =>
    app.inject({
      method: "POST",
      url: `/api/jobs/${id}/advance`,
      payload: payload as never,
    });
  const advanceRaw = (id: number | string, raw: string) =>
    app.inject({
      method: "POST",
      url: `/api/jobs/${id}/advance`,
      headers: { "content-type": "application/json" },
      payload: raw,
    });
  const row = (id: number) => app.prisma.sprayJob.findUniqueOrThrow({ where: { id } });
  const details = (res: Res) => res.json().error.details as { field: string; message: string }[];

  describe("happy path", () => {
    it("PLANNED -> IN_PROGRESS with no body: exact DTO, other fields unchanged", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      await sleep(20);
      const res = await advance(job.id);
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(Object.keys(body).sort()).toEqual(EXPECTED_KEYS);
      expect(body).toMatchObject({
        id: job.id,
        fieldName: "Test Field",
        crop: "Corn",
        productName: "Test Product",
        pilotName: "Test Pilot",
        droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
        applicationRate: 2.5,
        areaAcres: 100,
        scheduledDate: "2026-12-22",
        windMph: 5,
        status: "IN_PROGRESS",
        totalGal: 250,
        tankLoads: 24,
        highWind: false,
        canAdvance: true,
        alert: null,
        createdAt: job.createdAt.toISOString(),
      });
      const after = await row(job.id);
      expect(after).toEqual({ ...job, status: "IN_PROGRESS", updatedAt: after.updatedAt });
      expect(after.updatedAt.getTime()).toBeGreaterThan(job.updatedAt.getTime());
      expect(body.updatedAt).toBe(after.updatedAt.toISOString());
    });

    it("IN_PROGRESS with stored wind 8 and no body -> COMPLETED, wind stays 8", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 8 });
      await sleep(20);
      const res = await advance(job.id);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        status: "COMPLETED",
        windMph: 8,
        highWind: false,
        alert: null,
        createdAt: job.createdAt.toISOString(),
      });
      expect(Object.keys(res.json()).sort()).toEqual(EXPECTED_KEYS);
      const after = await row(job.id);
      expect(after).toEqual({ ...job, status: "COMPLETED", updatedAt: after.updatedAt });
      expect(after.updatedAt.getTime()).toBeGreaterThan(job.updatedAt.getTime());
      expect(res.json().updatedAt).toBe(after.updatedAt.toISOString());
    });

    it("IN_PROGRESS with body wind 14.99 and no stored wind -> COMPLETED, wind saved", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      const res = await advance(job.id, { windMph: 14.99 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: 14.99, highWind: true });
      expect(res.json().alert).toBe(HIGH_WIND_ALERT);
      const after = await row(job.id);
      expect(after.status).toBe("COMPLETED");
      expect(after.windMph).toBe(14.99);
    });

    it("full walk PLANNED -> IN_PROGRESS -> COMPLETED through two calls", async () => {
      const job = await createJob(app.prisma);
      const first = await advance(job.id, { windMph: 6 });
      expect(first.statusCode).toBe(200);
      expect(first.json()).toMatchObject({ status: "IN_PROGRESS", windMph: 6 });
      const second = await advance(job.id, { windMph: 9 });
      expect(second.statusCode).toBe(200);
      expect(second.json()).toMatchObject({ status: "COMPLETED", windMph: 9 });
      expect(new Date(second.json().updatedAt).getTime()).toBeGreaterThanOrEqual(
        new Date(first.json().updatedAt).getTime(),
      );
      const after = await row(job.id);
      expect(after).toEqual({ ...job, status: "COMPLETED", windMph: 9, updatedAt: after.updatedAt });
    });
  });

  describe("wind rule when completing (effective wind from body or stored)", () => {
    it.each([
      ["body", 9.99, false],
      ["body", 10, true],
      ["body", 14.99, true],
      ["body", 0, false],
    ])("%s wind %s completes (highWind %s)", async (_src, wind, high) => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      const res = await advance(job.id, { windMph: wind });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: wind, highWind: high });
      expect(res.json().alert).toBe(high ? HIGH_WIND_ALERT : null);
      expect(await row(job.id)).toMatchObject({ status: "COMPLETED", windMph: wind });
    });

    it.each([
      [9.99, false],
      [10, true],
      [14.99, true],
      [0, false],
    ])("stored wind %s completes with no body (highWind %s)", async (wind, high) => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: wind });
      const res = await advance(job.id);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: wind, highWind: high });
      expect(res.json().alert).toBe(high ? HIGH_WIND_ALERT : null);
    });

    it.each([15, 15.01, 40])("body wind %s -> 422 WIND_TOO_HIGH, row unchanged", async (wind) => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 8 });
      const res = await advance(job.id, { windMph: wind });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it.each([15, 15.01])("stored wind %s with no body -> 422 WIND_TOO_HIGH, row unchanged", async (wind) => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: wind });
      const res = await advance(job.id);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it("no wind anywhere -> 422 WIND_REQUIRED, row unchanged (no body and {})", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      for (const payload of [undefined, {}]) {
        const res = await advance(job.id, payload);
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("WIND_REQUIRED");
        expect(await row(job.id)).toEqual(job);
      }
    });
  });

  describe("body wind overrides stored wind", () => {
    it("stored 8 + body 12 -> completes with 12", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 8 });
      const res = await advance(job.id, { windMph: 12 });
      expect(res.statusCode).toBe(200);
      expect(res.json().windMph).toBe(12);
      expect((await row(job.id)).windMph).toBe(12);
    });

    it("stored 8 + body 15 -> 422 and stored stays 8", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 8 });
      const res = await advance(job.id, { windMph: 15 });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it("stored 20 + body 5 -> completes with 5 (stored 20 would have blocked)", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 20 });
      const res = await advance(job.id, { windMph: 5 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: 5 });
      expect((await row(job.id)).windMph).toBe(5);
    });

    it("stored 20 + no body -> 422 WIND_TOO_HIGH", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 20 });
      const res = await advance(job.id);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it("stored 12 + body 0 -> completes with 0 (zero overrides, it is not 'missing')", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 12 });
      const res = await advance(job.id, { windMph: 0 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: 0, highWind: false });
      expect((await row(job.id)).windMph).toBe(0);
    });
  });

  describe("wind rule when starting (same rule as completing; boundaries live in @spraylog/shared)", () => {
    it("stored wind 14.9 and no body -> 200 and wind unchanged", async () => {
      const job = await createJob(app.prisma, { windMph: 14.9 });
      const res = await advance(job.id);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "IN_PROGRESS", windMph: 14.9, canAdvance: true });
      expect(await row(job.id)).toMatchObject({ status: "IN_PROGRESS", windMph: 14.9 });
    });

    it("no wind anywhere -> 422 WIND_REQUIRED, row unchanged (no body and {})", async () => {
      const job = await createJob(app.prisma);
      for (const payload of [undefined, {}]) {
        const res = await advance(job.id, payload);
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("WIND_REQUIRED");
        expect(await row(job.id)).toEqual(job);
      }
    });

    it("stored wind 15 and no body -> 422 WIND_TOO_HIGH, row unchanged", async () => {
      const job = await createJob(app.prisma, { windMph: 15 });
      const res = await advance(job.id);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it("body wind 15 over a stored 3 -> 422 WIND_TOO_HIGH and the stored wind stays", async () => {
      const job = await createJob(app.prisma, { windMph: 3 });
      const res = await advance(job.id, { windMph: 15 });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_TOO_HIGH");
      expect(await row(job.id)).toEqual(job);
    });

    it("body wind saves the wind with the status, over a stored one that would have blocked", async () => {
      const job = await createJob(app.prisma, { windMph: 20 });
      const res = await advance(job.id, { windMph: 12 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "IN_PROGRESS", windMph: 12, highWind: true });
      expect(await row(job.id)).toMatchObject({ status: "IN_PROGRESS", windMph: 12 });
    });

    it("body wind is saved when the job had none; 0 counts as recorded", async () => {
      const job = await createJob(app.prisma);
      const res = await advance(job.id, { windMph: 0 });
      expect(res.statusCode).toBe(200);
      expect(await row(job.id)).toMatchObject({ status: "IN_PROGRESS", windMph: 0 });
    });

    it("body wind -1 -> 422 and nothing changes", async () => {
      const job = await createJob(app.prisma, { windMph: 3 });
      const res = await advance(job.id, { windMph: -1 });
      expect(res.statusCode).toBe(422);
      expect(details(res)).toContainEqual({ field: "windMph", message: NEGATIVE_MESSAGE });
      expect(await row(job.id)).toEqual(job);
    });
  });

  describe("already COMPLETED", () => {
    it("-> 409 INVALID_STATUS_TRANSITION and the row is completely unchanged", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const res = await advance(job.id, { windMph: 1 });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("INVALID_STATUS_TRANSITION");
      expect(await row(job.id)).toEqual(job);
    });

    it("repeated calls after completing stay 409 and change nothing", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      expect((await advance(job.id)).statusCode).toBe(200);
      const completed = await row(job.id);
      for (let i = 0; i < 3; i++) {
        const res = await advance(job.id);
        expect(res.statusCode).toBe(409);
        expect(res.json().error.code).toBe("INVALID_STATUS_TRANSITION");
      }
      expect(await row(job.id)).toEqual(completed);
    });
  });

  describe("no way to skip or go back", () => {
    it.each([
      { status: "COMPLETED" },
      { status: "PLANNED" },
      { status: "IN_PROGRESS" },
      { status: "nope" },
      { windMph: 12, status: "COMPLETED" },
    ])("body %j -> 422 on status, job stays PLANNED", async (body) => {
      const job = await createJob(app.prisma);
      const res = await advance(job.id, body);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(details(res)).toContainEqual({ field: "status", message: STATUS_MESSAGE });
      expect(await row(job.id)).toEqual(job);
    });

    it("documents behavior: PATCH with status is 422 too, so no route moves a job backwards", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      const res = await app.inject({
        method: "PATCH",
        url: `/api/jobs/${job.id}`,
        payload: { status: "PLANNED" },
      });
      expect(res.statusCode).toBe(422);
      expect(details(res)).toContainEqual({
        field: "status",
        message: "Status cannot be changed here; use the advance endpoint.",
      });
      expect(await row(job.id)).toEqual(job);
    });
  });

  describe("validation", () => {
    it.each([
      [{ windMph: null }, NUMBER_MESSAGE],
      [{ windMph: "10" }, NUMBER_MESSAGE],
      [{ windMph: true }, NUMBER_MESSAGE],
      [{ windMph: -0.01 }, NEGATIVE_MESSAGE],
    ])("body %j -> 422 and nothing written", async (body, message) => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      const res = await advance(job.id, body);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(details(res)).toEqual([{ field: "windMph", message }]);
      expect(await row(job.id)).toEqual(job);
    });

    it.each(["[]", '"text"', "42"])("non-object JSON body %s -> 422", async (raw) => {
      const job = await createJob(app.prisma);
      const res = await advanceRaw(job.id, raw);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(await row(job.id)).toEqual(job);
    });

    it("rejects a JSON body `null` with 422 and does not advance the job", async () => {
      const job = await createJob(app.prisma);
      const res = await advanceRaw(job.id, "null");
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      const row = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: job.id } });
      expect(row.status).toBe("PLANNED");
    });

    it("unknown keys are ignored", async () => {
      const job = await createJob(app.prisma);
      const res = await advance(job.id, { foo: "bar", windMph: 5 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "IN_PROGRESS", windMph: 5 });
    });

    it("{} with application/json -> 200", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      const res = await advanceRaw(job.id, "{}");
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("IN_PROGRESS");
    });

    it("application/json with an EMPTY body is treated as no body -> 200 and advances", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      const res = await advanceRaw(job.id, "");
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("IN_PROGRESS");
      expect((await row(job.id)).status).toBe("IN_PROGRESS");
    });

    it("application/json with an EMPTY body completes an IN_PROGRESS job that has a stored wind", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      const res = await advanceRaw(job.id, "");
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("COMPLETED");
      expect((await row(job.id)).status).toBe("COMPLETED");
    });

    it("malformed JSON -> 400 BAD_REQUEST", async () => {
      const job = await createJob(app.prisma);
      const res = await advanceRaw(job.id, '{"windMph": ');
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("BAD_REQUEST");
      expect(await row(job.id)).toEqual(job);
    });
  });

  describe("not found and ids", () => {
    it("nonexistent id -> 404", async () => {
      const res = await advance(999999);
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Job 999999 not found." } });
    });

    it.each(["abc", "0", "-1", "1.5", "01", "2147483648"])("invalid id %s -> 422 on id", async (id) => {
      const res = await advance(id);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(details(res).map((d) => d.field)).toEqual(["id"]);
    });

    it("documents behavior: invalid id + invalid body -> 422 on id only (id is validated first)", async () => {
      const res = await advance("abc", { windMph: -1 });
      expect(res.statusCode).toBe(422);
      expect([...new Set(details(res).map((d) => d.field))]).toEqual(["id"]);
    });

    it("documents behavior: invalid body for a nonexistent id -> 422 (body is validated before the lookup)", async () => {
      const res = await advance(999999, { windMph: -1 });
      expect(res.statusCode).toBe(422);
      expect(details(res).map((d) => d.field)).toEqual(["windMph"]);
    });
  });

  describe("interaction with PATCH", () => {
    it("after completion PATCH -> 409 JOB_NOT_EDITABLE", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      expect((await advance(job.id)).statusCode).toBe(200);
      const res = await app.inject({
        method: "PATCH",
        url: `/api/jobs/${job.id}`,
        payload: { fieldName: "Late edit" },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().error.code).toBe("JOB_NOT_EDITABLE");
      expect((await row(job.id)).fieldName).toBe("Test Field");
    });

    it("PATCH wind on an IN_PROGRESS job, then advance with no body completes with that wind", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 20 });
      const patched = await app.inject({
        method: "PATCH",
        url: `/api/jobs/${job.id}`,
        payload: { windMph: 7 },
      });
      expect(patched.statusCode).toBe(200);
      const res = await advance(job.id);
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ status: "COMPLETED", windMph: 7 });
    });

    it("PATCH windMph null, then advance with no body -> 422 WIND_REQUIRED", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 7 });
      const patched = await app.inject({
        method: "PATCH",
        url: `/api/jobs/${job.id}`,
        payload: { windMph: null },
      });
      expect(patched.statusCode).toBe(200);
      const res = await advance(job.id);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("WIND_REQUIRED");
      expect((await row(job.id)).status).toBe("IN_PROGRESS");
    });
  });

  describe("interaction with detail and list", () => {
    it("the advanced job shows in GET /:id and under the right ?status= filter only", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      const ids = async (status: string) =>
        (
          (await app.inject({ method: "GET", url: `/api/jobs?status=${status}` })).json() as {
            id: number;
          }[]
        ).map((j) => j.id);

      expect(await ids("PLANNED")).toContain(job.id);
      expect((await advance(job.id)).statusCode).toBe(200);

      const detail = await app.inject({ method: "GET", url: `/api/jobs/${job.id}` });
      expect(detail.json().status).toBe("IN_PROGRESS");
      expect(await ids("PLANNED")).not.toContain(job.id);
      expect(await ids("IN_PROGRESS")).toContain(job.id);

      expect((await advance(job.id, { windMph: 4 })).statusCode).toBe(200);
      expect(await ids("IN_PROGRESS")).not.toContain(job.id);
      expect(await ids("COMPLETED")).toContain(job.id);
      const detail2 = await app.inject({ method: "GET", url: `/api/jobs/${job.id}` });
      expect(detail2.json()).toMatchObject({ status: "COMPLETED", windMph: 4 });
    });
  });

  describe("concurrency", () => {
    it("two simultaneous advances on a PLANNED job: exactly one 200 and one 409, ends IN_PROGRESS", async () => {
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { windMph: 5, fieldName: `Race ${i}` });
        const results = await Promise.all([advance(job.id), advance(job.id)]);
        const codes = results.map((r) => r.statusCode).sort();
        expect(codes).toEqual([200, 409]);
        const loser = results.find((r) => r.statusCode === 409)!;
        expect(loser.json().error.code).toBe("INVALID_STATUS_TRANSITION");
        expect((await row(job.id)).status).toBe("IN_PROGRESS");
      }
    });
  });

  describe("isolation", () => {
    it("does not touch other jobs", async () => {
      const [a, target, c] = [
        await createJob(app.prisma, { fieldName: "Neighbor A", windMph: 3 }),
        await createJob(app.prisma, { fieldName: "Target", windMph: 5 }),
        await createJob(app.prisma, { fieldName: "Neighbor C", status: "IN_PROGRESS", windMph: 4 }),
      ];
      expect((await advance(target.id)).statusCode).toBe(200);
      expect(await row(a.id)).toEqual(a);
      expect(await row(c.id)).toEqual(c);
    });
  });
});
