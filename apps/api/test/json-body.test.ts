import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";
import { countActive, countAll, rawJob } from "./helpers/soft-delete.js";

const JSON_CT = { "content-type": "application/json" };
const REQUIRED = [
  "applicationRate",
  "areaAcres",
  "crop",
  "droneModel",
  "fieldName",
  "pilotName",
  "productName",
  "scheduledDate",
].sort();
const AT_LEAST_ONE = "At least one field must be provided.";
const BAD_REQUEST = { error: { code: "BAD_REQUEST", message: "Malformed or unsupported request." } };
const WHITESPACE = ["  ", "\n", "\r\n\t"];

const validCreate = (o: Record<string, unknown> = {}) => ({
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  droneModel: "T50",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: "2026-12-22",
  windMph: 5,
  ...o,
});

describe("application/json body parser (integration)", () => {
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

  type Headers = Record<string, string>;
  const create = (payload?: string, headers: Headers = JSON_CT) =>
    app.inject({ method: "POST", url: "/api/jobs", headers, payload });
  const update = (id: number, payload?: string, headers: Headers = JSON_CT) =>
    app.inject({ method: "PATCH", url: `/api/jobs/${id}`, headers, payload });
  const advance = (id: number, payload?: string, headers: Headers = JSON_CT) =>
    app.inject({ method: "POST", url: `/api/jobs/${id}/advance`, headers, payload });
  const remove = (id: number, payload?: string, headers: Headers = JSON_CT) =>
    app.inject({ method: "DELETE", url: `/api/jobs/${id}`, headers, payload });
  const row = (id: number) => app.prisma.sprayJob.findUniqueOrThrow({ where: { id } });
  const fieldsOf = (res: Awaited<ReturnType<typeof app.inject>>) =>
    [...new Set((res.json().error.details as { field: string }[]).map((d) => d.field))].sort();

  // "No body" variants: every one must behave exactly like a request without a body.
  const emptyVariants: [string, string | undefined, Headers][] = [
    ["payload ''", "", JSON_CT],
    ["no payload", undefined, JSON_CT],
    ["content-length: 0", undefined, { ...JSON_CT, "content-length": "0" }],
    ...WHITESPACE.map((w): [string, string, Headers] => [`whitespace ${JSON.stringify(w)}`, w, JSON_CT]),
  ];

  describe.each(emptyVariants)("empty body with JSON header (%s)", (_n, payload, headers) => {
    it("POST create -> 422, one detail per required field, nothing created", async () => {
      const res = await create(payload, headers);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(fieldsOf(res)).toEqual(REQUIRED);
      expect(await countAll(app.prisma)).toBe(0);
    });

    it("PATCH -> 422 'At least one field must be provided.' and row untouched", async () => {
      const job = await createJob(app.prisma);
      const res = await update(job.id, payload, headers);
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(JSON.stringify(res.json().error)).toContain(AT_LEAST_ONE);
      expect(await row(job.id)).toEqual(job);
    });

    it("POST advance -> 200 and advances (same as no body)", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      const res = await advance(job.id, payload, headers);
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("IN_PROGRESS");
      expect((await row(job.id)).status).toBe("IN_PROGRESS");
    });

    it("POST advance completes with a stored wind", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS", windMph: 5 });
      const res = await advance(job.id, payload, headers);
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("COMPLETED");
    });

    it("DELETE -> 204 and soft-deleted (row kept)", async () => {
      const job = await createJob(app.prisma);
      const res = await remove(job.id, payload, headers);
      expect(res.statusCode).toBe(204);
      expect((await rawJob(app.prisma, job.id))?.deletedAt).toBeInstanceOf(Date);
      expect(await countAll(app.prisma)).toBe(1);
      expect(await countActive(app.prisma)).toBe(0);
    });
  });

  describe("valid JSON bodies are unchanged", () => {
    it("create round trip, incl. unicode and nested objects ignored", async () => {
      const res = await create(
        JSON.stringify(validCreate({ fieldName: "Fazenda São João ✓ 🚜", extra: { nested: { deep: [1, 2] } } })),
      );
      expect(res.statusCode).toBe(201);
      expect(res.json().fieldName).toBe("Fazenda São João ✓ 🚜");
      expect(res.json()).not.toHaveProperty("extra");
      expect(await countAll(app.prisma)).toBe(1);
    });

    it("create with unicode and no extras -> 201", async () => {
      const res = await create(JSON.stringify(validCreate({ fieldName: "Fazenda São João ✓ 🚜" })));
      expect(res.statusCode).toBe(201);
      expect(res.json().fieldName).toBe("Fazenda São João ✓ 🚜");
    });

    it("update round trip", async () => {
      const job = await createJob(app.prisma);
      const res = await update(job.id, '{"fieldName":"Renamed ✓"}');
      expect(res.statusCode).toBe(200);
      expect(res.json().fieldName).toBe("Renamed ✓");
    });

    it("advance with a windMph body, with leading whitespace", async () => {
      const job = await createJob(app.prisma, { status: "IN_PROGRESS" });
      const res = await advance(job.id, '  {"windMph": 5}');
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe("COMPLETED");
      expect((await row(job.id)).windMph).toBe(5);
    });

    it("leading/trailing whitespace around a valid create body", async () => {
      const res = await create(`  \n${JSON.stringify(validCreate())}\r\n `);
      expect(res.statusCode).toBe(201);
    });
  });

  describe("malformed JSON -> 400 BAD_REQUEST, nothing changes", () => {
    const bad = ["{", '{"a":}', "[", "undefined", "{'a':1}", '{"a":1} x', '{"fieldName":"trunc'];

    it.each(bad)("create %j", async (p) => {
      const res = await create(p);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(BAD_REQUEST);
      expect(await countAll(app.prisma)).toBe(0);
    });

    it.each(bad)("update %j", async (p) => {
      const job = await createJob(app.prisma);
      const res = await update(job.id, p);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(BAD_REQUEST);
      expect(await row(job.id)).toEqual(job);
    });

    it.each(bad)("advance %j", async (p) => {
      const job = await createJob(app.prisma);
      const res = await advance(job.id, p);
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(BAD_REQUEST);
      expect(await row(job.id)).toEqual(job);
    });

    it("delete with a malformed body -> 400 and not deleted", async () => {
      const job = await createJob(app.prisma);
      const res = await remove(job.id, "{");
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(BAD_REQUEST);
      expect((await row(job.id)).deletedAt).toBeNull();
    });
  });

  describe("non-object JSON values", () => {
    it("null: advance -> 422 (documented: null is NOT treated as an empty body)", async () => {
      const job = await createJob(app.prisma);
      const res = await advance(job.id, "null");
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(await row(job.id)).toEqual(job);
    });

    it.each(["[]", '"text"', "42", "true"])("%s -> 422 on create/update/advance, no side effects", async (p) => {
      const job = await createJob(app.prisma);
      const before = await countAll(app.prisma);

      const c = await create(p);
      expect(c.statusCode).toBe(422);
      expect(c.json().error.code).toBe("VALIDATION_ERROR");

      const u = await update(job.id, p);
      expect(u.statusCode).toBe(422);
      expect(u.json().error.code).toBe("VALIDATION_ERROR");

      const a = await advance(job.id, p);
      expect(a.statusCode).toBe(422);
      expect(a.json().error.code).toBe("VALIDATION_ERROR");

      expect(await countAll(app.prisma)).toBe(before);
      expect(await row(job.id)).toEqual(job);
    });

    it("null on create/update -> 422 (nullish coalescing treats it as an empty object)", async () => {
      const job = await createJob(app.prisma);
      const c = await create("null");
      expect(c.statusCode).toBe(422);
      expect(fieldsOf(c)).toEqual(REQUIRED);
      const u = await update(job.id, "null");
      expect(u.statusCode).toBe(422);
      expect(await row(job.id)).toEqual(job);
    });
  });

  describe("prototype poisoning", () => {
    const payloads = ['{"__proto__":{"x":1}}', '{"constructor":{"prototype":{"x":1}}}'];

    it.each(payloads)("%s -> 400 on every write route, nothing written, no pollution", async (p) => {
      const job = await createJob(app.prisma);
      for (const res of [await create(p), await update(job.id, p), await advance(job.id, p), await remove(job.id, p)]) {
        expect(res.statusCode).toBe(400);
        expect(res.json()).toEqual(BAD_REQUEST);
      }
      expect(await countAll(app.prisma)).toBe(1);
      expect(await row(job.id)).toEqual(job);
      expect(({} as Record<string, unknown>).x).toBeUndefined();
      expect((Object.prototype as Record<string, unknown>).x).toBeUndefined();
    });
  });

  describe("body size limit (Fastify default 1 MiB)", () => {
    const LIMIT = 1_048_576;
    const padded = (bytes: number) => {
      const prefix = '{"fieldName":"';
      const suffix = '"}';
      return prefix + "a".repeat(bytes - prefix.length - suffix.length) + suffix;
    };

    it("just over the limit -> rejected with the standard error body, nothing created", async () => {
      const body = padded(LIMIT + 1);
      expect(Buffer.byteLength(body)).toBe(LIMIT + 1);
      const res = await create(body);
      // Fastify answers 413 (FST_ERR_CTP_BODY_TOO_LARGE); the error handler maps every 4xx to 400.
      expect(res.statusCode).toBe(400);
      expect(res.json()).toEqual(BAD_REQUEST);
      expect(await countAll(app.prisma)).toBe(0);
    });

    it("exactly at the limit is accepted by the parser (-> 422 validation, not a parser error)", async () => {
      const res = await create(padded(LIMIT));
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
    });

    it("just under the limit is parsed (-> 422 validation, not a parser error)", async () => {
      const res = await create(padded(LIMIT - 1));
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(await countAll(app.prisma)).toBe(0);
    });
  });

  describe("content-type variants", () => {
    it("application/json; charset=utf-8 works with empty and non-empty bodies", async () => {
      const h = { "content-type": "application/json; charset=utf-8" };
      const empty = await create("", h);
      expect(empty.statusCode).toBe(422);
      expect(fieldsOf(empty)).toEqual(REQUIRED);
      const ok = await create(JSON.stringify(validCreate()), h);
      expect(ok.statusCode).toBe(201);
    });

    it("uppercase Application/JSON works as for lowercase (empty and non-empty)", async () => {
      const h = { "content-type": "Application/JSON" };
      const empty = await create("", h);
      expect(empty.statusCode).toBe(422);
      const ok = await create(JSON.stringify(validCreate()), h);
      expect(ok.statusCode).toBe(201);
    });

    it("text/plain with a valid JSON string is NOT changed by this slice (documented: 422, B3 will change it)", async () => {
      const res = await create(JSON.stringify(validCreate()), { "content-type": "text/plain" });
      expect(res.statusCode).toBe(422);
      expect(await countAll(app.prisma)).toBe(0);
    });

    it("no content-type with no body still works as before (create -> 422, advance -> 200, delete -> 204)", async () => {
      const job = await createJob(app.prisma, { windMph: 5 });
      const c = await app.inject({ method: "POST", url: "/api/jobs" });
      expect(c.statusCode).toBe(422);
      const a = await app.inject({ method: "POST", url: `/api/jobs/${job.id}/advance` });
      expect(a.statusCode).toBe(200);
      const d = await app.inject({ method: "DELETE", url: `/api/jobs/${job.id}` });
      expect(d.statusCode).toBe(204);
    });
  });

  describe("GET routes and health are unaffected", () => {
    it.each(["/api/jobs", "/api/crops", "/api/drone-models"])(
      "GET %s with JSON header and no body -> 200",
      async (url) => {
        const res = await app.inject({ method: "GET", url, headers: JSON_CT });
        expect(res.statusCode).toBe(200);
      },
    );

    it("GET /api/jobs/:id with JSON header", async () => {
      const job = await createJob(app.prisma);
      const res = await app.inject({ method: "GET", url: `/api/jobs/${job.id}`, headers: JSON_CT });
      expect(res.statusCode).toBe(200);
      expect(res.json().id).toBe(job.id);
    });

    it("health check with JSON header", async () => {
      const res = await app.inject({ method: "GET", url: "/api/health", headers: JSON_CT });
      expect(res.statusCode).toBe(200);
    });
  });
});
