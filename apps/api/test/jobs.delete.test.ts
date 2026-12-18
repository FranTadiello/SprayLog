import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";

const ID_MESSAGE = "id must be a positive integer between 1 and 2147483647.";
const notFoundMessage = (id: number | string) => `Job ${id} not found.`;

describe("DELETE /api/jobs/:id", () => {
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

  const del = (id: number | string, extra: Record<string, unknown> = {}) =>
    app.inject({ method: "DELETE", url: `/api/jobs/${id}`, ...extra });
  const count = () => app.prisma.sprayJob.count();
  const exists = async (id: number) =>
    (await app.prisma.sprayJob.findUnique({ where: { id } })) !== null;

  describe("success", () => {
    it.each([
      ["PLANNED", {}],
      ["IN_PROGRESS", {}],
      ["COMPLETED", { windMph: 5 }],
    ] as const)("deletes a %s job: 204, empty body, no content-type", async (status, extra) => {
      const job = await createJob(app.prisma, { status, ...extra });
      const res = await del(job.id);
      expect(res.statusCode).toBe(204);
      expect(res.body).toBe("");
      expect(res.headers["content-type"]).toBeUndefined();
      expect(await exists(job.id)).toBe(false);
      expect(await count()).toBe(0);
    });
  });

  describe("after delete", () => {
    it("GET, PATCH and advance return 404; lists no longer contain the job", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      const other = await createJob(app.prisma, { status: "IN_PROGRESS", fieldName: "Other" });
      expect((await del(job.id)).statusCode).toBe(204);

      const get = await app.inject({ method: "GET", url: `/api/jobs/${job.id}` });
      expect(get.statusCode).toBe(404);
      expect(get.json().error.code).toBe("NOT_FOUND");
      expect(get.json().error.message).toBe(notFoundMessage(job.id));

      const all = (await app.inject({ method: "GET", url: "/api/jobs" })).json();
      expect(all.map((j: { id: number }) => j.id)).toEqual([other.id]);
      const filtered = (
        await app.inject({ method: "GET", url: "/api/jobs?status=IN_PROGRESS" })
      ).json();
      expect(filtered.map((j: { id: number }) => j.id)).toEqual([other.id]);

      const patch = await app.inject({
        method: "PATCH",
        url: `/api/jobs/${job.id}`,
        payload: { fieldName: "Renamed" },
      });
      expect(patch.statusCode).toBe(404);
      expect(patch.json().error.message).toBe(notFoundMessage(job.id));

      const adv = await app.inject({
        method: "POST",
        url: `/api/jobs/${job.id}/advance`,
        payload: {},
      });
      expect(adv.statusCode).toBe(404);
      expect(adv.json().error.message).toBe(notFoundMessage(job.id));
      expect(await count()).toBe(1);
    });

    it("documents behavior: a second DELETE is NOT idempotent -> 404 NOT_FOUND", async () => {
      const job = await createJob(app.prisma);
      expect((await del(job.id)).statusCode).toBe(204);
      const second = await del(job.id);
      expect(second.statusCode).toBe(404);
      expect(second.json().error.code).toBe("NOT_FOUND");
      expect(second.json().error.message).toBe(notFoundMessage(job.id));
    });
  });

  describe("scope of the delete", () => {
    it("deletes only the target row; the others are unchanged", async () => {
      const a = await createJob(app.prisma, { fieldName: "Field A" });
      const b = await createJob(app.prisma, { fieldName: "Field B", status: "IN_PROGRESS" });
      const c = await createJob(app.prisma, {
        fieldName: "Field C",
        status: "COMPLETED",
        windMph: 5,
        cropName: "Wheat",
        droneCode: "T25",
      });
      expect(await count()).toBe(3);
      expect((await del(b.id)).statusCode).toBe(204);
      expect(await count()).toBe(2);
      expect(await exists(b.id)).toBe(false);
      expect(await app.prisma.sprayJob.findUnique({ where: { id: a.id } })).toEqual(a);
      expect(await app.prisma.sprayJob.findUnique({ where: { id: c.id } })).toEqual(c);
    });

    it("never deletes the crop or drone model (counts and endpoints unchanged)", async () => {
      const job = await createJob(app.prisma, { cropName: "Wheat", droneCode: "T25" });
      expect((await del(job.id)).statusCode).toBe(204);
      expect(await app.prisma.crop.count()).toBe(5);
      expect(await app.prisma.droneModel.count()).toBe(3);
      expect(await app.prisma.crop.findUnique({ where: { id: job.cropId } })).not.toBeNull();
      expect(
        await app.prisma.droneModel.findUnique({ where: { id: job.droneModelId } }),
      ).not.toBeNull();
      const crops = (await app.inject({ method: "GET", url: "/api/crops" })).json();
      const drones = (await app.inject({ method: "GET", url: "/api/drone-models" })).json();
      expect(crops).toHaveLength(5);
      expect(drones).toHaveLength(3);
    });
  });

  describe("ids", () => {
    it.each([999999, 2147483647])("valid but nonexistent id %i -> 404", async (id) => {
      const job = await createJob(app.prisma);
      const res = await del(id);
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
      expect(res.json().error.message).toBe(notFoundMessage(id));
      expect(await exists(job.id)).toBe(true);
      expect(await count()).toBe(1);
    });

    it.each(["abc", "0", "-1", "+1", "1.5", "1e3", "01", "2147483648", "99999999999"])(
      "invalid id %s -> 422 on `id`, nothing deleted",
      async (id) => {
        await createJob(app.prisma);
        await createJob(app.prisma, { fieldName: "Second" });
        const res = await del(encodeURIComponent(id));
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("VALIDATION_ERROR");
        expect(res.json().error.details).toEqual([{ field: "id", message: ID_MESSAGE }]);
        expect(await count()).toBe(2);
      },
    );

    it("documents behavior: id is validated (422) before the database is touched", async () => {
      // "1" exists; "01" must not be read as 1.
      const job = await createJob(app.prisma);
      expect(job.id).toBe(1);
      const res = await del("01");
      expect(res.statusCode).toBe(422);
      expect(await exists(1)).toBe(true);
    });
  });

  describe("request details", () => {
    it("documents behavior: DELETE with a JSON body is accepted and the body ignored", async () => {
      const job = await createJob(app.prisma);
      const res = await del(job.id, { payload: { force: true } });
      expect(res.statusCode).toBe(204);
      expect(res.body).toBe("");
      expect(await exists(job.id)).toBe(false);
    });

    it("documents behavior: content-type JSON with an empty body", async () => {
      const job = await createJob(app.prisma);
      const res = await del(job.id, {
        headers: { "content-type": "application/json" },
        payload: "",
      });
      // Fastify's JSON parser also runs for DELETE: an empty JSON body is rejected before the
      // handler, so nothing is deleted. (Same as PATCH.)
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("BAD_REQUEST");
      expect(await exists(job.id)).toBe(true);
    });

    it("documents behavior: query string is ignored (?force=true still just deletes)", async () => {
      const job = await createJob(app.prisma);
      const keep = await createJob(app.prisma, { fieldName: "Keep" });
      const res = await app.inject({ method: "DELETE", url: `/api/jobs/${job.id}?force=true` });
      expect(res.statusCode).toBe(204);
      expect(await exists(job.id)).toBe(false);
      expect(await exists(keep.id)).toBe(true);
    });

    it("documents behavior: DELETE on the collection has no route -> 404", async () => {
      const job = await createJob(app.prisma);
      const res = await app.inject({ method: "DELETE", url: "/api/jobs" });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
      expect(res.json().error.message).toBe("Route DELETE /api/jobs not found.");
      expect(await exists(job.id)).toBe(true);
    });
  });

  describe("races", () => {
    it("two parallel DELETEs of the same job: exactly one 204 and one 404, never 500", async () => {
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { fieldName: `Race ${i}` });
        const results = await Promise.all([del(job.id), del(job.id)]);
        const codes = results.map((r) => r.statusCode).sort();
        expect(codes).toEqual([204, 404]);
        const notFound = results.find((r) => r.statusCode === 404)!;
        expect(notFound.json().error.message).toBe(notFoundMessage(job.id));
        expect(await exists(job.id)).toBe(false);
      }
    });

    it("two parallel DELETEs of different jobs both succeed", async () => {
      const a = await createJob(app.prisma, { fieldName: "Job A" });
      const b = await createJob(app.prisma, { fieldName: "Job B" });
      const results = await Promise.all([del(a.id), del(b.id)]);
      expect(results.map((r) => r.statusCode)).toEqual([204, 204]);
      expect(await count()).toBe(0);
    });

    it("parallel advance and DELETE: row gone, only 200/204/404 (never 500)", async () => {
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { fieldName: `Adv ${i}` });
        const [adv, rm] = await Promise.all([
          app.inject({ method: "POST", url: `/api/jobs/${job.id}/advance`, payload: {} }),
          del(job.id),
        ]);
        expect([200, 404]).toContain(adv.statusCode);
        expect([204, 404]).toContain(rm.statusCode);
        expect(rm.statusCode).toBe(204); // the job existed, so the delete always wins or follows
        expect(await exists(job.id)).toBe(false);
      }
    });
  });

  describe("end to end", () => {
    it("create via API, read, delete, read again -> 404", async () => {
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
        },
      });
      expect(created.statusCode).toBe(201);
      const id = created.json().id as number;

      const read = await app.inject({ method: "GET", url: `/api/jobs/${id}` });
      expect(read.statusCode).toBe(200);
      expect(read.json().fieldName).toBe("North 40");

      expect((await del(id)).statusCode).toBe(204);

      const again = await app.inject({ method: "GET", url: `/api/jobs/${id}` });
      expect(again.statusCode).toBe(404);
      expect(again.json().error.message).toBe(notFoundMessage(id));
    });
  });
});
