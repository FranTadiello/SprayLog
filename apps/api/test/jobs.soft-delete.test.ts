import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";
import { countActive, countAll, deletedAtOf, rawJob } from "./helpers/soft-delete.js";

const notFoundMessage = (id: number | string) => `Job ${id} not found.`;
const DTO_KEYS = [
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
const CREATE_PAYLOAD = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  droneModel: "T50",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: "2026-12-22",
};

describe("soft delete (integration)", () => {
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

  const del = (id: number) => app.inject({ method: "DELETE", url: `/api/jobs/${id}` });
  const get = (id: number) => app.inject({ method: "GET", url: `/api/jobs/${id}` });
  const list = async (query = "") =>
    (await app.inject({ method: "GET", url: `/api/jobs${query}` })).json() as { id: number }[];
  const ids = async (query = "") => (await list(query)).map((j) => j.id);
  const patch = (id: number, payload: Record<string, unknown>) =>
    app.inject({ method: "PATCH", url: `/api/jobs/${id}`, payload });
  const advance = (id: number, payload: Record<string, unknown> = {}) =>
    app.inject({ method: "POST", url: `/api/jobs/${id}/advance`, payload });

  describe("deleted jobs are hidden everywhere", () => {
    it("GET by id -> 404 NOT_FOUND with the exact message", async () => {
      const job = await createJob(app.prisma);
      expect((await del(job.id)).statusCode).toBe(204);
      const res = await get(job.id);
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
      expect(res.json().error.message).toBe(notFoundMessage(job.id));
    });

    it("list and every status filter only show active jobs", async () => {
      const planned = [
        await createJob(app.prisma, { fieldName: "P keep" }),
        await createJob(app.prisma, { fieldName: "P gone" }),
      ];
      const inProgress = [
        await createJob(app.prisma, { fieldName: "I keep", status: "IN_PROGRESS" }),
        await createJob(app.prisma, { fieldName: "I gone", status: "IN_PROGRESS" }),
      ];
      const completed = [
        await createJob(app.prisma, { fieldName: "C keep", status: "COMPLETED", windMph: 5 }),
        await createJob(app.prisma, { fieldName: "C gone", status: "COMPLETED", windMph: 5 }),
      ];
      for (const [, gone] of [planned, inProgress, completed]) {
        expect((await del(gone!.id)).statusCode).toBe(204);
      }
      const keepIds = [planned[0]!.id, inProgress[0]!.id, completed[0]!.id];
      expect((await ids()).sort()).toEqual([...keepIds].sort());
      expect(await ids("?status=PLANNED")).toEqual([planned[0]!.id]);
      expect(await ids("?status=IN_PROGRESS")).toEqual([inProgress[0]!.id]);
      expect(await ids("?status=COMPLETED")).toEqual([completed[0]!.id]);
      expect(await countAll(app.prisma)).toBe(6);
      expect(await countActive(app.prisma)).toBe(3);
    });

    it("an empty list is returned once every job is deleted", async () => {
      const a = await createJob(app.prisma);
      const b = await createJob(app.prisma, { status: "IN_PROGRESS" });
      await del(a.id);
      await del(b.id);
      expect(await list()).toEqual([]);
      expect(await list("?status=IN_PROGRESS")).toEqual([]);
    });

    it("PATCH -> 404 and the stored row is unchanged", async () => {
      const job = await createJob(app.prisma, { fieldName: "Original" });
      await del(job.id);
      const before = await rawJob(app.prisma, job.id);
      const res = await patch(job.id, { fieldName: "Renamed", areaAcres: 7 });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
      expect(res.json().error.message).toBe(notFoundMessage(job.id));
      expect(await rawJob(app.prisma, job.id)).toEqual(before);
    });

    it("POST advance -> 404 and status/wind unchanged", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      await del(job.id);
      const before = await rawJob(app.prisma, job.id);
      const res = await advance(job.id, { windMph: 5 });
      expect(res.statusCode).toBe(404);
      expect(res.json().error.code).toBe("NOT_FOUND");
      expect(res.json().error.message).toBe(notFoundMessage(job.id));
      const after = await rawJob(app.prisma, job.id);
      expect(after).toEqual(before);
      expect(after!.status).toBe("IN_PROGRESS");
      expect(after!.windMph).toBeNull();
    });

    it("a second DELETE -> 404 and deletedAt is NOT overwritten", async () => {
      const job = await createJob(app.prisma);
      expect((await del(job.id)).statusCode).toBe(204);
      const first = (await deletedAtOf(app.prisma, job.id)) as Date;
      expect(first).toBeInstanceOf(Date);
      await new Promise((r) => setTimeout(r, 15));
      const second = await del(job.id);
      expect(second.statusCode).toBe(404);
      expect(second.json().error.message).toBe(notFoundMessage(job.id));
      expect((await deletedAtOf(app.prisma, job.id))!.getTime()).toBe(first.getTime());
    });

    it("an invalid body on PATCH of a deleted job is still validated first (422), not 404", async () => {
      // documents behavior: request validation runs before the lookup
      const job = await createJob(app.prisma);
      await del(job.id);
      const res = await patch(job.id, { areaAcres: -1 });
      expect(res.statusCode).toBe(422);
    });
  });

  describe("COMPLETED jobs (rastreabilidade)", () => {
    it("soft-deleting a COMPLETED job keeps the row with wind, status and deletedAt", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 7.5 });
      const res = await del(job.id);
      expect(res.statusCode).toBe(204);
      expect(res.body).toBe("");
      const row = await rawJob(app.prisma, job.id);
      expect(row).not.toBeNull();
      expect(row!.status).toBe("COMPLETED");
      expect(row!.windMph).toBe(7.5);
      expect(row!.fieldName).toBe(job.fieldName);
      expect(row!.deletedAt).toBeInstanceOf(Date);
      expect(Math.abs(Date.now() - row!.deletedAt!.getTime())).toBeLessThan(10_000);
      expect((await get(job.id)).statusCode).toBe(404);
      expect(await ids("?status=COMPLETED")).toEqual([]);
    });
  });

  describe("deletedAt never leaks", () => {
    it("is absent from create, get, list, patch and advance responses", async () => {
      const created = await app.inject({ method: "POST", url: "/api/jobs", payload: CREATE_PAYLOAD });
      expect(created.statusCode).toBe(201);
      const id = created.json().id as number;
      expect(Object.keys(created.json()).sort()).toEqual(DTO_KEYS);

      const got = await get(id);
      expect(Object.keys(got.json()).sort()).toEqual(DTO_KEYS);

      const listed = await list();
      expect(Object.keys(listed[0]!).sort()).toEqual(DTO_KEYS);

      const patched = await patch(id, { fieldName: "North 41" });
      expect(patched.statusCode).toBe(200);
      expect(Object.keys(patched.json()).sort()).toEqual(DTO_KEYS);

      const adv = await advance(id, { windMph: 5 });
      expect(adv.statusCode).toBe(200);
      expect(Object.keys(adv.json()).sort()).toEqual(DTO_KEYS);

      for (const body of [created.body, got.body, JSON.stringify(listed), patched.body, adv.body]) {
        expect(body).not.toContain("deletedAt");
      }
    });

    it("error bodies of a deleted job do not mention deletedAt either", async () => {
      const job = await createJob(app.prisma);
      await del(job.id);
      for (const res of [await get(job.id), await patch(job.id, { fieldName: "Zz" }), await advance(job.id)]) {
        expect(res.body).not.toContain("deletedAt");
      }
    });
  });

  describe("neighbors and reference data", () => {
    it("deleting one job leaves the others untouched (active and total counts)", async () => {
      const a = await createJob(app.prisma, { fieldName: "Field A" });
      const b = await createJob(app.prisma, { fieldName: "Field B" });
      const c = await createJob(app.prisma, { fieldName: "Field C", status: "IN_PROGRESS" });
      expect((await del(b.id)).statusCode).toBe(204);
      expect(await countAll(app.prisma)).toBe(3);
      expect(await countActive(app.prisma)).toBe(2);
      expect(await rawJob(app.prisma, a.id)).toEqual(a);
      expect(await rawJob(app.prisma, c.id)).toEqual(c);
      expect(await get(a.id)).toMatchObject({ statusCode: 200 });
      expect(await get(c.id)).toMatchObject({ statusCode: 200 });
    });

    it("crops and drone models are untouched and still listed", async () => {
      const job = await createJob(app.prisma, { cropName: "Wheat", droneCode: "T25" });
      await del(job.id);
      expect(await app.prisma.crop.count()).toBe(5);
      expect(await app.prisma.droneModel.count()).toBe(3);
      expect((await app.inject({ method: "GET", url: "/api/crops" })).json()).toHaveLength(5);
      expect((await app.inject({ method: "GET", url: "/api/drone-models" })).json()).toHaveLength(3);
    });
  });

  describe("list ordering and filtering with soft-deleted rows in between", () => {
    it("keeps scheduledDate desc, id desc (ties) and skips deleted rows", async () => {
      const day = new Date("2026-12-22");
      const older = await createJob(app.prisma, { fieldName: "Older", scheduledDate: new Date("2026-12-20") });
      const t1 = await createJob(app.prisma, { fieldName: "Tie 1", scheduledDate: day });
      const t2 = await createJob(app.prisma, { fieldName: "Tie 2 gone", scheduledDate: day });
      const t3 = await createJob(app.prisma, { fieldName: "Tie 3", scheduledDate: day });
      const t4 = await createJob(app.prisma, { fieldName: "Tie 4 gone", scheduledDate: day });
      const t5 = await createJob(app.prisma, { fieldName: "Tie 5", scheduledDate: day });
      const newest = await createJob(app.prisma, { fieldName: "Newest", scheduledDate: new Date("2026-12-30") });
      await del(t2.id);
      await del(t4.id);
      expect(await ids()).toEqual([newest.id, t5.id, t3.id, t1.id, older.id]);
      expect(await ids("?status=PLANNED")).toEqual([newest.id, t5.id, t3.id, t1.id, older.id]);
      expect(await ids("?status=COMPLETED")).toEqual([]);
    });

    it("a status filter only counts active rows of that status", async () => {
      const keep = await createJob(app.prisma, { status: "IN_PROGRESS", fieldName: "Keep" });
      const gone = await createJob(app.prisma, { status: "IN_PROGRESS", fieldName: "Gone" });
      await createJob(app.prisma, { status: "PLANNED", fieldName: "Other status" });
      await del(gone.id);
      expect(await ids("?status=IN_PROGRESS")).toEqual([keep.id]);
    });
  });

  describe("ids and end to end", () => {
    it("create -> delete -> create: new ids are never reused and the new job works", async () => {
      const first = (await app.inject({ method: "POST", url: "/api/jobs", payload: CREATE_PAYLOAD })).json();
      expect((await del(first.id)).statusCode).toBe(204);
      const secondRes = await app.inject({ method: "POST", url: "/api/jobs", payload: CREATE_PAYLOAD });
      expect(secondRes.statusCode).toBe(201);
      const second = secondRes.json();
      expect(second.id).toBeGreaterThan(first.id);
      expect((await get(second.id)).statusCode).toBe(200);
      expect((await advance(second.id, { windMph: 5 })).json().status).toBe("IN_PROGRESS");
      expect(await ids()).toEqual([second.id]);
      expect(await countAll(app.prisma)).toBe(2);
      expect((await get(first.id)).statusCode).toBe(404);
    });
  });

  describe("races", () => {
    it("parallel DELETEs of the same job: one 204, one 404, a single row with ONE deletedAt (x5)", async () => {
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { fieldName: `Race ${i}` });
        const results = await Promise.all([del(job.id), del(job.id)]);
        expect(results.map((r) => r.statusCode).sort()).toEqual([204, 404]);
        expect(results.find((r) => r.statusCode === 404)!.json().error.message).toBe(notFoundMessage(job.id));
        expect(await app.prisma.sprayJob.count({ where: { id: job.id } })).toBe(1);
        const stamp = await deletedAtOf(app.prisma, job.id);
        expect(stamp).toBeInstanceOf(Date);
        // no later write may move the timestamp
        await new Promise((r) => setTimeout(r, 5));
        expect((await deletedAtOf(app.prisma, job.id))!.getTime()).toBe(stamp!.getTime());
      }
    });

    it("parallel advance + DELETE: allowed responses {advance 200|404, delete 204}; ends soft-deleted (x5)", async () => {
      const outcomes = new Set<string>();
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { windMph: 5, fieldName: `Adv ${i}` });
        const [adv, rm] = await Promise.all([advance(job.id), del(job.id)]);
        expect([200, 404]).toContain(adv.statusCode);
        expect(rm.statusCode).toBe(204); // the job existed and nothing else can remove it
        const row = (await rawJob(app.prisma, job.id))!;
        expect(row.deletedAt).toBeInstanceOf(Date);
        // Possible combinations (both are valid, which one happens depends on the interleaving):
        //  - advance 200 -> status IN_PROGRESS (advance committed before the delete)
        //  - advance 404 -> status PLANNED     (delete committed first, advance saw no active row)
        // 200 with PLANNED or 404 with IN_PROGRESS would be bugs.
        if (adv.statusCode === 200) expect(row.status).toBe("IN_PROGRESS");
        else expect(row.status).toBe("PLANNED");
        outcomes.add(`${adv.statusCode}/${row.status}`);
        expect((await get(job.id)).statusCode).toBe(404);
      }
      expect([...outcomes].every((o) => ["200/IN_PROGRESS", "404/PLANNED"].includes(o))).toBe(true);
    });

    it("parallel PATCH + DELETE: allowed responses {patch 200|404, delete 204}; ends soft-deleted (x5)", async () => {
      for (let i = 0; i < 5; i++) {
        const job = await createJob(app.prisma, { fieldName: `Patch ${i}` });
        const [pat, rm] = await Promise.all([patch(job.id, { fieldName: "Renamed" }), del(job.id)]);
        expect([200, 404]).toContain(pat.statusCode);
        expect(rm.statusCode).toBe(204);
        const row = (await rawJob(app.prisma, job.id))!;
        expect(row.deletedAt).toBeInstanceOf(Date);
        // patch 200 -> renamed before the delete; patch 404 -> delete won, name untouched.
        if (pat.statusCode === 200) expect(row.fieldName).toBe("Renamed");
        else expect(row.fieldName).toBe(`Patch ${i}`);
      }
    });
  });
});
