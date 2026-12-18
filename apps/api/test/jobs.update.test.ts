import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";

type Payload = Record<string, unknown>;
type Res = Awaited<ReturnType<FastifyInstance["inject"]>>;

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
const STATUS_MESSAGE = "Status cannot be changed here; use the advance endpoint.";
const AT_LEAST_ONE = "At least one field must be provided.";
const NOT_EDITABLE = "Completed jobs cannot be edited.";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const L = (n: number) => "a".repeat(n);

describe("PATCH /api/jobs/:id", () => {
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

  const patch = (id: number | string, payload?: Payload) =>
    app.inject({ method: "PATCH", url: `/api/jobs/${id}`, payload });
  const patchRaw = (id: number | string, raw: string) =>
    app.inject({
      method: "PATCH",
      url: `/api/jobs/${id}`,
      headers: { "content-type": "application/json" },
      payload: raw,
    });
  const row = (id: number) => app.prisma.sprayJob.findUniqueOrThrow({ where: { id } });
  const details = (res: Res) => res.json().error.details as { field: string; message: string }[];
  // A field can carry several details (e.g. scheduledDate: format + real-date), so dedupe.
  const fields = (res: Res) => [...new Set(details(res).map((d) => d.field))];

  describe("happy path", () => {
    it("returns 200 with the exact DTO and changes only the provided field", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      await sleep(20);
      const res = await patch(job.id, { fieldName: "Renamed" });
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(Object.keys(body).sort()).toEqual(EXPECTED_KEYS);
      expect(body).toMatchObject({
        id: job.id,
        fieldName: "Renamed",
        crop: "Corn",
        productName: "Test Product",
        pilotName: "Test Pilot",
        droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
        applicationRate: 2.5,
        areaAcres: 100,
        scheduledDate: "2026-12-22",
        windMph: 5,
        status: "PLANNED",
        totalGal: 250,
        tankLoads: 24,
        highWind: false,
        canComplete: true,
        alert: null,
        createdAt: job.createdAt.toISOString(),
      });
      const after = await row(job.id);
      expect(after).toEqual({ ...job, fieldName: "Renamed", updatedAt: after.updatedAt });
      expect(after.updatedAt.getTime()).toBeGreaterThan(job.updatedAt.getTime());
      expect(body.updatedAt).toBe(after.updatedAt.toISOString());
    });
  });

  describe("each field alone", () => {
    it("fieldName (trimmed)", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { fieldName: "  South 80  " });
      expect(res.statusCode).toBe(200);
      expect(res.json().fieldName).toBe("South 80");
      expect((await row(job.id)).fieldName).toBe("South 80");
    });

    it("crop", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { crop: "Wheat" });
      expect(res.statusCode).toBe(200);
      expect(res.json().crop).toBe("Wheat");
      const wheat = await app.prisma.crop.findUniqueOrThrow({ where: { name: "Wheat" } });
      expect((await row(job.id)).cropId).toBe(wheat.id);
    });

    it("productName", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { productName: "Fungicide X" });
      expect(res.json().productName).toBe("Fungicide X");
      expect((await row(job.id)).productName).toBe("Fungicide X");
    });

    it("pilotName", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { pilotName: "John Roe" });
      expect(res.json().pilotName).toBe("John Roe");
      expect((await row(job.id)).pilotName).toBe("John Roe");
    });

    it("droneModel", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { droneModel: "T40" });
      expect(res.json().droneModel).toEqual({ code: "T40", name: "Agras T40", tankGal: 10.5 });
      const t40 = await app.prisma.droneModel.findUniqueOrThrow({ where: { code: "T40" } });
      expect((await row(job.id)).droneModelId).toBe(t40.id);
    });

    it("applicationRate", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { applicationRate: 3 });
      expect(res.json().applicationRate).toBe(3);
      expect((await row(job.id)).applicationRate).toBe(3);
    });

    it("areaAcres", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { areaAcres: 50 });
      expect(res.json().areaAcres).toBe(50);
      expect((await row(job.id)).areaAcres).toBe(50);
    });

    it.each(["2027-01-15", "2026-12-31"])("scheduledDate %s (stored as UTC midnight)", async (d) => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { scheduledDate: d });
      expect(res.statusCode).toBe(200);
      expect(res.json().scheduledDate).toBe(d);
      expect((await row(job.id)).scheduledDate.toISOString()).toBe(`${d}T00:00:00.000Z`);
    });

    it("windMph", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { windMph: 7.5 });
      expect(res.json().windMph).toBe(7.5);
      expect((await row(job.id)).windMph).toBe(7.5);
    });

    it("multi-field patch", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, {
        fieldName: "Multi",
        crop: "Soybeans",
        productName: "Prod Z",
        pilotName: "Pat Pilot",
        droneModel: "T25",
        applicationRate: 1,
        areaAcres: 53,
        scheduledDate: "2027-03-01",
        windMph: 4,
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        id: job.id,
        fieldName: "Multi",
        crop: "Soybeans",
        productName: "Prod Z",
        pilotName: "Pat Pilot",
        droneModel: { code: "T25", name: "Agras T25", tankGal: 5.3 },
        applicationRate: 1,
        areaAcres: 53,
        scheduledDate: "2027-03-01",
        windMph: 4,
        status: "PLANNED",
        totalGal: 53,
        tankLoads: 10,
      });
    });
  });

  describe("derived values", () => {
    it("rate/area change recomputes totalGal and tankLoads", async () => {
      const job = await createJob(app.prisma); // 2.5 * 100 = 250 gal -> 24 loads
      const res = await patch(job.id, { applicationRate: 4, areaAcres: 200 });
      expect(res.json()).toMatchObject({ totalGal: 800, tankLoads: 77 });
    });

    it.each([
      [10.5, 1],
      [10.51, 2],
      [21, 2],
      [21.01, 3],
    ])("on T50, 1 gal/acre over %s acres -> %s tank loads (ceil)", async (area, loads) => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, { applicationRate: 1, areaAcres: area });
      expect(res.statusCode).toBe(200);
      expect(res.json().tankLoads).toBe(loads);
    });

    it("drone change T50 -> T25 changes tankLoads (10.5 vs 5.3 gal tank)", async () => {
      const job = await createJob(app.prisma); // 250 gal
      const before = await patch(job.id, { fieldName: "Touch" });
      expect(before.json().tankLoads).toBe(24);
      const res = await patch(job.id, { droneModel: "T25" });
      expect(res.json().tankLoads).toBe(48); // ceil(250 / 5.3)
      expect(res.json().totalGal).toBe(250);
    });

    it.each([
      [9.99, false, true],
      [10, true, true],
      [14.99, true, true],
      [15, true, false],
    ])("wind %s -> highWind %s, canComplete %s", async (wind, high, can) => {
      const job = await createJob(app.prisma);
      const body = (await patch(job.id, { windMph: wind })).json();
      expect(body.windMph).toBe(wind);
      expect(body.highWind).toBe(high);
      expect(body.canComplete).toBe(can);
      expect(body.alert).toBe(high ? "High wind, drift risk" : null);
    });

    it("windMph: null clears the wind", async () => {
      const job = await createJob(app.prisma, { windMph: 12 });
      const res = await patch(job.id, { windMph: null as never });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({
        windMph: null,
        highWind: false,
        canComplete: false,
        alert: null,
      });
      expect((await row(job.id)).windMph).toBeNull();
    });

    it("windMph: 0 is accepted", async () => {
      const job = await createJob(app.prisma, { windMph: 12 });
      const res = await patch(job.id, { windMph: 0 });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ windMph: 0, highWind: false, canComplete: true });
      expect((await row(job.id)).windMph).toBe(0);
    });
  });

  describe("status gate", () => {
    it.each(["PLANNED", "IN_PROGRESS"] as const)("edits a %s job", async (status) => {
      const job = await createJob(app.prisma, { status, windMph: 5 });
      const res = await patch(job.id, { fieldName: "Edited" });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ fieldName: "Edited", status });
      expect((await row(job.id)).status).toBe(status);
    });

    it("COMPLETED job -> 409 JOB_NOT_EDITABLE and the row is completely unchanged", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const res = await patch(job.id, { fieldName: "Nope", windMph: 1 });
      expect(res.statusCode).toBe(409);
      expect(res.json()).toEqual({ error: { code: "JOB_NOT_EDITABLE", message: NOT_EDITABLE } });
      expect(await row(job.id)).toEqual(job);
    });

    it("COMPLETED job with an INVALID body -> 422 (body validation runs first)", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      const res = await patch(job.id, { applicationRate: -1 });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(await row(job.id)).toEqual(job);
    });

    it("nonexistent id with a valid body -> 404", async () => {
      const res = await patch(999999, { fieldName: "Ghost" });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: { code: "NOT_FOUND", message: "Job 999999 not found." } });
    });
  });

  describe("order of checks", () => {
    it("invalid id + invalid body -> 422 on `id` only", async () => {
      const res = await patch("abc", { applicationRate: -1 });
      expect(res.statusCode).toBe(422);
      expect(fields(res)).toEqual(["id"]);
    });

    it("valid id + invalid body on a COMPLETED job -> 422", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      expect((await patch(job.id, { areaAcres: 0 })).statusCode).toBe(422);
    });

    it("nonexistent id + valid body -> 404", async () => {
      expect((await patch(424242, { fieldName: "Valid" })).statusCode).toBe(404);
    });

    it("nonexistent id + invalid body -> 422 (body is validated before the lookup)", async () => {
      expect((await patch(424242, { areaAcres: 0 })).statusCode).toBe(422);
    });

    it("COMPLETED + valid body -> 409", async () => {
      const job = await createJob(app.prisma, { status: "COMPLETED", windMph: 5 });
      expect((await patch(job.id, { fieldName: "Valid" })).statusCode).toBe(409);
    });
  });

  describe("status can never be changed", () => {
    it.each([
      [{ status: "COMPLETED" }],
      [{ status: "IN_PROGRESS" }],
      [{ status: "PLANNED" }],
      [{ status: "nope" }],
      [{ fieldName: "Ok field", status: "COMPLETED" }],
    ])("%j -> 422 on status, nothing written", async (body) => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, body);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(details(res)).toContainEqual({ field: "status", message: STATUS_MESSAGE });
      expect(await row(job.id)).toEqual(job);
    });
  });

  describe("validation (422), nothing written", () => {
    const invalid: [string, Payload, string][] = [
      ["fieldName 1 char", { fieldName: "a" }, "fieldName"],
      ["fieldName 81 chars", { fieldName: L(81) }, "fieldName"],
      ["fieldName whitespace-only", { fieldName: "     " }, "fieldName"],
      ["fieldName empty", { fieldName: "" }, "fieldName"],
      ["fieldName number", { fieldName: 12 }, "fieldName"],
      ["productName empty", { productName: "" }, "productName"],
      ["productName whitespace", { productName: "   " }, "productName"],
      ["productName 121 chars", { productName: L(121) }, "productName"],
      ["pilotName empty", { pilotName: "" }, "pilotName"],
      ["pilotName whitespace", { pilotName: "  " }, "pilotName"],
      ["pilotName 81 chars", { pilotName: L(81) }, "pilotName"],
      ["applicationRate 0", { applicationRate: 0 }, "applicationRate"],
      ["applicationRate 10.01", { applicationRate: 10.01 }, "applicationRate"],
      ["applicationRate negative", { applicationRate: -1 }, "applicationRate"],
      ["applicationRate string", { applicationRate: "2.5" }, "applicationRate"],
      ["areaAcres 0", { areaAcres: 0 }, "areaAcres"],
      ["areaAcres 2000.01", { areaAcres: 2000.01 }, "areaAcres"],
      ["areaAcres negative", { areaAcres: -5 }, "areaAcres"],
      ["windMph -0.01", { windMph: -0.01 }, "windMph"],
      ["windMph string", { windMph: "5" }, "windMph"],
      ["invalid crop", { crop: "Rice" }, "crop"],
      ["lowercase crop", { crop: "corn" }, "crop"],
      ["invalid droneModel", { droneModel: "T99" }, "droneModel"],
      ["scheduledDate dd/mm/yyyy", { scheduledDate: "22/12/2026" }, "scheduledDate"],
      ["scheduledDate with time", { scheduledDate: "2026-12-22T00:00:00Z" }, "scheduledDate"],
      ["scheduledDate non-padded", { scheduledDate: "2026-1-5" }, "scheduledDate"],
      ["scheduledDate 2026-02-30", { scheduledDate: "2026-02-30" }, "scheduledDate"],
      ["scheduledDate empty", { scheduledDate: "" }, "scheduledDate"],
      ["scheduledDate number", { scheduledDate: 20261222 }, "scheduledDate"],
    ];

    it.each(invalid)("%s", async (_label, body, field) => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, body);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(fields(res)).toEqual([field]);
      expect(await row(job.id)).toEqual(job);
    });

    it.each([
      [{ fieldName: "ab" }],
      [{ fieldName: L(80) }],
      [{ productName: "a" }],
      [{ productName: L(120) }],
      [{ pilotName: "a" }],
      [{ pilotName: L(80) }],
      [{ applicationRate: 0.01 }],
      [{ applicationRate: 10 }],
      [{ areaAcres: 0.01 }],
      [{ areaAcres: 2000 }],
      [{ windMph: 0 }],
      [{ scheduledDate: "2028-02-29" }],
    ])("accepts the boundary value %j", async (body) => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, body);
      expect(res.statusCode).toBe(200);
    });

    it("several invalid fields at once -> one detail per field", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, {
        fieldName: "a",
        productName: "",
        applicationRate: 0,
        areaAcres: 5000,
        windMph: -1,
        scheduledDate: "nope",
        crop: "Rice",
        droneModel: "T99",
      });
      expect(res.statusCode).toBe(422);
      expect(fields(res).sort()).toEqual(
        [
          "applicationRate",
          "areaAcres",
          "crop",
          "droneModel",
          "fieldName",
          "productName",
          "scheduledDate",
          "windMph",
        ].sort(),
      );
      expect(await row(job.id)).toEqual(job);
    });

    describe("empty / non-object bodies", () => {
      it("{} -> 422 'At least one field must be provided.'", async () => {
        const job = await createJob(app.prisma);
        const res = await patch(job.id, {});
        expect(res.statusCode).toBe(422);
        expect(details(res).map((d) => d.message)).toContain(AT_LEAST_ONE);
        expect(await row(job.id)).toEqual(job);
      });

      it("{ fieldName: undefined } (serialized as {}) -> 422", async () => {
        const job = await createJob(app.prisma);
        const res = await patchRaw(job.id, "{}");
        expect(res.statusCode).toBe(422);
        expect(details(res).map((d) => d.message)).toContain(AT_LEAST_ONE);
      });

      it("only unknown keys -> 422 (nothing left to update)", async () => {
        const job = await createJob(app.prisma);
        const res = await patch(job.id, { foo: "bar" });
        expect(res.statusCode).toBe(422);
        expect(await row(job.id)).toEqual(job);
      });

      it("no body and no content-type -> 422", async () => {
        const job = await createJob(app.prisma);
        const res = await app.inject({ method: "PATCH", url: `/api/jobs/${job.id}` });
        expect(res.statusCode).toBe(422);
        expect(details(res).map((d) => d.message)).toContain(AT_LEAST_ONE);
        expect(await row(job.id)).toEqual(job);
      });

      it.each(["null", "[]", '"text"', "42"])("JSON body %s -> 422", async (raw) => {
        const job = await createJob(app.prisma);
        const res = await patchRaw(job.id, raw);
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("VALIDATION_ERROR");
        expect(await row(job.id)).toEqual(job);
      });

      it("application/json with an empty body is treated as no body -> 422 'At least one field must be provided.'", async () => {
        const job = await createJob(app.prisma);
        const res = await patchRaw(job.id, "");
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("VALIDATION_ERROR");
        expect(JSON.stringify(res.json().error)).toContain(AT_LEAST_ONE);
        expect(await row(job.id)).toEqual(job);
      });

      it("malformed JSON -> 400 BAD_REQUEST", async () => {
        const job = await createJob(app.prisma);
        const res = await patchRaw(job.id, '{"fieldName": ');
        expect(res.statusCode).toBe(400);
        expect(res.json().error.code).toBe("BAD_REQUEST");
        expect(await row(job.id)).toEqual(job);
      });
    });
  });

  describe("unknown keys", () => {
    it("are ignored", async () => {
      const job = await createJob(app.prisma);
      const res = await patch(job.id, {
        fieldName: "Valid name",
        foo: "bar",
        id: 99,
        createdAt: "x",
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().id).toBe(job.id);
      expect(res.json().createdAt).toBe(job.createdAt.toISOString());
      const after = await row(job.id);
      expect(after.id).toBe(job.id);
      expect(after.createdAt).toEqual(job.createdAt);
      expect(after.fieldName).toBe("Valid name");
      expect(await app.prisma.sprayJob.count({ where: { id: 99 } })).toBe(0);
    });
  });

  describe("idempotence", () => {
    it("sending the same value again returns 200 and the same data", async () => {
      const job = await createJob(app.prisma);
      const first = await patch(job.id, { fieldName: "Same", windMph: 6 });
      const second = await patch(job.id, { fieldName: "Same", windMph: 6 });
      expect(second.statusCode).toBe(200);
      const { updatedAt: _a, ...a } = first.json();
      const { updatedAt: _b, ...b } = second.json();
      expect(b).toEqual(a);
    });
  });

  describe("missing reference rows (an unused row deleted from the test DB)", () => {
    it("crop -> 422 on crop, nothing written", async () => {
      const job = await createJob(app.prisma); // Corn; Wheat is unreferenced
      await app.prisma.crop.delete({ where: { name: "Wheat" } });
      const res = await patch(job.id, { crop: "Wheat", fieldName: "Should not apply" });
      expect(res.statusCode).toBe(422);
      expect(fields(res)).toEqual(["crop"]);
      expect(await row(job.id)).toEqual(job);
    });

    it("droneModel -> 422 on droneModel, nothing written", async () => {
      const job = await createJob(app.prisma);
      await app.prisma.droneModel.delete({ where: { code: "T25" } });
      const res = await patch(job.id, { droneModel: "T25" });
      expect(res.statusCode).toBe(422);
      expect(fields(res)).toEqual(["droneModel"]);
      expect(await row(job.id)).toEqual(job);
    });

    it("both -> one detail per field", async () => {
      const job = await createJob(app.prisma);
      await app.prisma.crop.delete({ where: { name: "Wheat" } });
      await app.prisma.droneModel.delete({ where: { code: "T25" } });
      const res = await patch(job.id, { crop: "Wheat", droneModel: "T25" });
      expect(res.statusCode).toBe(422);
      expect(fields(res).sort()).toEqual(["crop", "droneModel"]);
    });
  });

  describe("isolation and visibility", () => {
    it("does not affect other jobs", async () => {
      const a = await createJob(app.prisma, { fieldName: "Job A" });
      const b = await createJob(app.prisma, { fieldName: "Job B", status: "IN_PROGRESS" });
      const c = await createJob(app.prisma, { fieldName: "Job C", status: "COMPLETED", windMph: 5 });
      await patch(a.id, { fieldName: "A2", windMph: 9 });
      expect(await row(b.id)).toEqual(b);
      expect(await row(c.id)).toEqual(c);
    });

    it("the edit is visible via GET /api/jobs/:id and GET /api/jobs", async () => {
      const job = await createJob(app.prisma);
      const other = await createJob(app.prisma, { fieldName: "Other" });
      const patched = await patch(job.id, { fieldName: "Visible", droneModel: "T25" });
      const got = await app.inject({ method: "GET", url: `/api/jobs/${job.id}` });
      expect(got.json()).toEqual(patched.json());
      const list = (await app.inject({ method: "GET", url: "/api/jobs" })).json() as {
        id: number;
        fieldName: string;
      }[];
      expect(list.find((j) => j.id === job.id)).toEqual(patched.json());
      expect(list.find((j) => j.id === other.id)?.fieldName).toBe("Other");
    });
  });

  describe("invalid ids", () => {
    it.each(["abc", "0", "-1", "1.5", "01", "2147483648"])("id %s -> 422 on id", async (id) => {
      const res = await patch(id, { fieldName: "Valid name" });
      expect(res.statusCode).toBe(422);
      expect(fields(res)).toEqual(["id"]);
    });
  });
});
