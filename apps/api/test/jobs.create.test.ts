import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, resetDatabase, seedReferenceData } from "./helpers/index.js";

type Payload = Record<string, unknown>;

/** A valid payload; every test overrides only what it is about. */
const validPayload = (overrides: Payload = {}): Payload => ({
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  droneModel: "T50",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: "2026-12-22",
  windMph: 5,
  ...overrides,
});

const without = (key: string): Payload => {
  const p = validPayload();
  delete p[key];
  return p;
};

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

const fieldsOf = (res: { json: () => { error: { details: { field: string }[] } } }) =>
  res.json().error.details.map((d) => d.field);

describe("POST /api/jobs", () => {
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

  const post = (payload: Payload) => app.inject({ method: "POST", url: "/api/jobs", payload });

  const created = async (payload: Payload) => {
    const res = await post(payload);
    expect(res.statusCode).toBe(201);
    return res.json();
  };

  /** Expects a 422 VALIDATION_ERROR with a detail for `field`, and nothing persisted. */
  const expectFieldError = async (payload: Payload, field: string) => {
    const res = await post(payload);
    expect(res.statusCode).toBe(422);
    const { error } = res.json();
    expect(error.code).toBe("VALIDATION_ERROR");
    expect(fieldsOf(res)).toContain(field);
    for (const d of error.details) expect(d.message.length).toBeGreaterThan(0);
    expect(await app.prisma.sprayJob.count()).toBe(0);
  };

  describe("happy path", () => {
    it("returns 201 with exactly the documented keys and values", async () => {
      const res = await post(validPayload());
      expect(res.statusCode).toBe(201);
      expect(res.headers["content-type"]).toMatch(/^application\/json/);
      const body = res.json();
      expect(Object.keys(body).sort()).toEqual(EXPECTED_KEYS);
      expect(body).toMatchObject({
        fieldName: "North 40",
        crop: "Corn",
        productName: "Glyphosate",
        pilotName: "Jane Doe",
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
      });
      expect(Object.keys(body.droneModel).sort()).toEqual(["code", "name", "tankGal"]);
      expect(typeof body.id).toBe("number");
    });

    it("returns createdAt and updatedAt as ISO strings", async () => {
      const body = await created(validPayload());
      expect(body.createdAt).toMatch(ISO);
      expect(body.updatedAt).toMatch(ISO);
      expect(new Date(body.createdAt).toISOString()).toBe(body.createdAt);
    });

    it("persists the row with the resolved relations", async () => {
      const body = await created(validPayload({ crop: "Wheat", droneModel: "T25" }));
      const row = await app.prisma.sprayJob.findUniqueOrThrow({
        where: { id: body.id },
        include: { crop: true, droneModel: true },
      });
      expect(row.fieldName).toBe("North 40");
      expect(row.crop.name).toBe("Wheat");
      expect(row.droneModel.code).toBe("T25");
      expect(row.status).toBe("PLANNED");
      expect(row.productName).toBe("Glyphosate");
      expect(row.pilotName).toBe("Jane Doe");
      expect(Number(row.applicationRate)).toBe(2.5);
      expect(Number(row.areaAcres)).toBe(100);
      expect(Number(row.windMph)).toBe(5);
      expect(row.scheduledDate.toISOString()).toBe("2026-12-22T00:00:00.000Z");
      expect(row.createdAt.toISOString()).toBe(body.createdAt);
    });

    it.each(["Corn", "Soybeans", "Wheat", "Pasture", "Other"])("accepts crop %s", async (crop) => {
      expect((await created(validPayload({ crop }))).crop).toBe(crop);
    });

    it.each([
      ["T50", 10.5],
      ["T40", 10.5],
      ["T25", 5.3],
    ])("returns the %s drone from the database (tankGal %s)", async (droneModel, tankGal) => {
      const body = await created(validPayload({ droneModel }));
      expect(body.droneModel.code).toBe(droneModel);
      expect(body.droneModel.tankGal).toBe(tankGal);
    });

    it("increases the job count by exactly 1 and leaves other rows untouched", async () => {
      const first = await created(validPayload({ fieldName: "First" }));
      const before = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: first.id } });
      expect(await app.prisma.sprayJob.count()).toBe(1);
      const second = await created(validPayload({ fieldName: "Second" }));
      expect(await app.prisma.sprayJob.count()).toBe(2);
      expect(second.id).not.toBe(first.id);
      const after = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: first.id } });
      expect(after).toEqual(before);
      expect(await app.prisma.crop.count()).toBe(5);
      expect(await app.prisma.droneModel.count()).toBe(3);
    });
  });

  describe("calculations in the response", () => {
    it.each([
      // rate, area, drone, totalGal, tankLoads
      [2.5, 100, "T25", 250, 48], // 250 / 5.3 = 47.17 -> 48
      [2, 10.5, "T50", 21, 2], // exactly 2 loads
      [2, 10.505, "T50", 21.01, 3], // just over 2 loads
      [3, 85.5, "T50", 256.5, 25],
      [2.25, 160, "T40", 360, 35],
      [5, 21, "T50", 105, 10], // exact multiple
      [0.5, 21.2, "T50", 10.6, 2],
      [0.01, 1, "T50", 0.01, 1], // tiny job still needs 1 load
    ])("rate %s x area %s on %s -> totalGal %s, %s loads", async (rate, area, drone, total, loads) => {
      const body = await created(validPayload({ applicationRate: rate, areaAcres: area, droneModel: drone }));
      expect(body.totalGal).toBe(total);
      expect(body.tankLoads).toBe(loads);
    });

    it("rounds totalGal to 2 decimals", async () => {
      const body = await created(validPayload({ applicationRate: 1.33, areaAcres: 1.33 }));
      expect(body.totalGal).toBe(1.77);
    });

    it("handles the maximum job (10 gal/acre x 2000 acres on T25)", async () => {
      const body = await created(validPayload({ applicationRate: 10, areaAcres: 2000, droneModel: "T25" }));
      expect(body.totalGal).toBe(20000);
      expect(body.tankLoads).toBe(3774);
    });

    it("echoes applicationRate and areaAcres as JSON numbers", async () => {
      const body = await created(validPayload({ applicationRate: 2.25, areaAcres: 160.5 }));
      expect(body.applicationRate).toBe(2.25);
      expect(body.areaAcres).toBe(160.5);
    });
  });

  describe("wind rules in the response", () => {
    it("omitted windMph -> null, no alert, cannot complete", async () => {
      const body = await created(without("windMph"));
      expect(body.windMph).toBeNull();
      expect(body).toMatchObject({ highWind: false, canComplete: false, alert: null });
    });

    it("explicit null windMph behaves like omitted and is stored as NULL", async () => {
      const body = await created(validPayload({ windMph: null }));
      expect(body).toMatchObject({ windMph: null, highWind: false, canComplete: false, alert: null });
      const row = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: body.id } });
      expect(row.windMph).toBeNull();
    });

    it.each([
      [0, false, true],
      [9.99, false, true],
      [10, true, true],
      [14.99, true, true],
      [15, true, false],
      [40, true, false],
    ])("windMph %s -> highWind %s, canComplete %s", async (windMph, highWind, canComplete) => {
      const body = await created(validPayload({ windMph }));
      expect(body.windMph).toBe(windMph);
      expect(body.highWind).toBe(highWind);
      expect(body.canComplete).toBe(canComplete);
      expect(body.alert).toBe(highWind ? "High wind, drift risk" : null);
    });
  });

  describe("server-controlled fields", () => {
    it("always creates PLANNED and ignores status, id, timestamps and unknown keys", async () => {
      const res = await post(
        validPayload({
          status: "COMPLETED",
          id: 999,
          createdAt: "2000-01-01T00:00:00.000Z",
          updatedAt: "2000-01-01T00:00:00.000Z",
          junk: "x",
          totalGal: 1,
        }),
      );
      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.status).toBe("PLANNED");
      expect(body.id).not.toBe(999);
      expect(body.createdAt).not.toBe("2000-01-01T00:00:00.000Z");
      expect(body.updatedAt).not.toBe("2000-01-01T00:00:00.000Z");
      expect(body.totalGal).toBe(250);
      expect(Object.keys(body).sort()).toEqual(EXPECTED_KEYS);
      const row = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: body.id } });
      expect(row.status).toBe("PLANNED");
    });

    it("ignores an invalid status value instead of rejecting it", async () => {
      const res = await post(validPayload({ status: "NOPE" }));
      expect(res.statusCode).toBe(201);
      expect(res.json().status).toBe("PLANNED");
    });
  });

  describe("trimming", () => {
    it("trims fieldName, productName and pilotName in the response and in the DB", async () => {
      const body = await created(
        validPayload({ fieldName: "  North 40 ", productName: "\tGlyphosate ", pilotName: " Jane Doe  " }),
      );
      expect(body.fieldName).toBe("North 40");
      expect(body.productName).toBe("Glyphosate");
      expect(body.pilotName).toBe("Jane Doe");
      const row = await app.prisma.sprayJob.findUniqueOrThrow({ where: { id: body.id } });
      expect(row.fieldName).toBe("North 40");
      expect(row.productName).toBe("Glyphosate");
      expect(row.pilotName).toBe("Jane Doe");
    });

    it("applies length limits after trimming", async () => {
      const body = await created(validPayload({ fieldName: ` ${"a".repeat(80)} ` }));
      expect(body.fieldName).toHaveLength(80);
      await resetDatabase(app.prisma);
      await seedReferenceData(app.prisma);
      await expectFieldError(validPayload({ fieldName: ` ${"a".repeat(81)} ` }), "fieldName");
    });
  });

  describe("validation: fieldName", () => {
    it.each([2, 80])("accepts %s characters", async (len) => {
      expect((await post(validPayload({ fieldName: "a".repeat(len) }))).statusCode).toBe(201);
    });
    it.each([1, 81])("rejects %s characters", (len) =>
      expectFieldError(validPayload({ fieldName: "a".repeat(len) }), "fieldName"),
    );
    it("rejects an empty string", () => expectFieldError(validPayload({ fieldName: "" }), "fieldName"));
    it("rejects whitespace only", () => expectFieldError(validPayload({ fieldName: "     " }), "fieldName"));
    it("rejects a missing fieldName", () => expectFieldError(without("fieldName"), "fieldName"));
    it("rejects a non-string fieldName", () => expectFieldError(validPayload({ fieldName: 123 }), "fieldName"));
  });

  describe.each([
    ["productName", 120],
    ["pilotName", 80],
  ])("validation: %s", (field, max) => {
    it("accepts 1 character", async () => {
      expect((await post(validPayload({ [field]: "a" }))).statusCode).toBe(201);
    });
    it("accepts the maximum length", async () => {
      expect((await post(validPayload({ [field]: "a".repeat(max) }))).statusCode).toBe(201);
    });
    it("rejects maximum + 1 characters", () => expectFieldError(validPayload({ [field]: "a".repeat(max + 1) }), field));
    it("rejects an empty string", () => expectFieldError(validPayload({ [field]: "" }), field));
    it("rejects whitespace only", () => expectFieldError(validPayload({ [field]: "   " }), field));
    it("rejects a missing value", () => expectFieldError(without(field), field));
    it("rejects null", () => expectFieldError(validPayload({ [field]: null }), field));
  });

  describe("validation: applicationRate", () => {
    it.each([0.01, 10])("accepts %s", async (applicationRate) => {
      const res = await post(validPayload({ applicationRate }));
      expect(res.statusCode).toBe(201);
      expect(res.json().applicationRate).toBe(applicationRate);
    });
    it.each([0, 10.01, -1, -0.01])("rejects %s", (applicationRate) =>
      expectFieldError(validPayload({ applicationRate }), "applicationRate"),
    );
    it("rejects a numeric string", () => expectFieldError(validPayload({ applicationRate: "2.5" }), "applicationRate"));
    it("rejects null", () => expectFieldError(validPayload({ applicationRate: null }), "applicationRate"));
    it("rejects a missing value", () => expectFieldError(without("applicationRate"), "applicationRate"));
  });

  describe("validation: areaAcres", () => {
    it.each([0.01, 2000])("accepts %s", async (areaAcres) => {
      const res = await post(validPayload({ areaAcres }));
      expect(res.statusCode).toBe(201);
      expect(res.json().areaAcres).toBe(areaAcres);
    });
    it.each([0, 2000.01, -5])("rejects %s", (areaAcres) => expectFieldError(validPayload({ areaAcres }), "areaAcres"));
    it("rejects a numeric string", () => expectFieldError(validPayload({ areaAcres: "100" }), "areaAcres"));
    it("rejects a missing value", () => expectFieldError(without("areaAcres"), "areaAcres"));
  });

  describe("validation: windMph", () => {
    it("rejects -0.01", () => expectFieldError(validPayload({ windMph: -0.01 }), "windMph"));
    it("rejects a numeric string", () => expectFieldError(validPayload({ windMph: "5" }), "windMph"));
    it("rejects a boolean", () => expectFieldError(validPayload({ windMph: true }), "windMph"));
  });

  describe("validation: crop and droneModel", () => {
    it.each(["Rice", "corn", "", "CORN"])("rejects crop %j", (crop) =>
      expectFieldError(validPayload({ crop }), "crop"),
    );
    it("rejects a missing crop", () => expectFieldError(without("crop"), "crop"));
    it.each(["T99", "t50", "", "Agras T50"])("rejects droneModel %j", (droneModel) =>
      expectFieldError(validPayload({ droneModel }), "droneModel"),
    );
    it("rejects a missing droneModel", () => expectFieldError(without("droneModel"), "droneModel"));
  });

  describe("validation: scheduledDate", () => {
    it.each(["22/12/2026", "2026-1-5", "2026-12-22T00:00:00Z", "tomorrow", "", "20261222"])(
      "rejects wrong format %j",
      (scheduledDate) => expectFieldError(validPayload({ scheduledDate }), "scheduledDate"),
    );
    it.each(["2026-02-30", "2026-13-01", "2026-00-10", "2026-04-31", "2027-02-29"])(
      "rejects impossible calendar date %s",
      (scheduledDate) => expectFieldError(validPayload({ scheduledDate }), "scheduledDate"),
    );
    it("rejects a missing scheduledDate", () => expectFieldError(without("scheduledDate"), "scheduledDate"));
    it("rejects a non-string scheduledDate", () =>
      expectFieldError(validPayload({ scheduledDate: 20261222 }), "scheduledDate"));
    it("accepts a leap day and returns it unchanged", async () => {
      expect((await created(validPayload({ scheduledDate: "2028-02-29" }))).scheduledDate).toBe("2028-02-29");
    });
    it("returns the same calendar day for year-end and year-start dates (no timezone shift)", async () => {
      expect((await created(validPayload({ scheduledDate: "2026-12-31" }))).scheduledDate).toBe("2026-12-31");
      expect((await created(validPayload({ scheduledDate: "2027-01-01" }))).scheduledDate).toBe("2027-01-01");
    });
    it("accepts past dates (no business rule forbids them)", async () => {
      expect((await post(validPayload({ scheduledDate: "2020-01-01" }))).statusCode).toBe(201);
    });
  });

  describe("validation: multiple errors", () => {
    it("returns one detail per invalid field", async () => {
      const res = await post(
        validPayload({ fieldName: "a", crop: "Rice", applicationRate: 0, areaAcres: 5000, windMph: -1 }),
      );
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(fieldsOf(res).sort()).toEqual(["applicationRate", "areaAcres", "crop", "fieldName", "windMph"]);
    });

    it("empty object -> details for every required field (and not for windMph)", async () => {
      const res = await post({});
      expect(res.statusCode).toBe(422);
      expect(fieldsOf(res).sort()).toEqual(
        [
          "applicationRate",
          "areaAcres",
          "crop",
          "droneModel",
          "fieldName",
          "pilotName",
          "productName",
          "scheduledDate",
        ].sort(),
      );
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });
  });

  describe("request parsing", () => {
    const raw = (headers: Record<string, string>, payload?: string) =>
      app.inject({ method: "POST", url: "/api/jobs", headers, payload });

    it("returns 400 BAD_REQUEST for malformed JSON", async () => {
      const res = await raw({ "content-type": "application/json" }, '{"fieldName": "x",');
      expect(res.statusCode).toBe(400);
      expect(res.json().error.code).toBe("BAD_REQUEST");
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });

    it("empty body with JSON content-type is treated as no body -> 422 with one detail per required field", async () => {
      const res = await raw({ "content-type": "application/json" }, "");
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      const fields = res
        .json()
        .error.details.map((d: { field: string }) => d.field)
        .sort();
      expect(fields).toEqual(
        [
          "applicationRate",
          "areaAcres",
          "crop",
          "droneModel",
          "fieldName",
          "pilotName",
          "productName",
          "scheduledDate",
        ].sort(),
      );
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });

    it("reports every required field when there is no body and no content-type", async () => {
      const res = await app.inject({ method: "POST", url: "/api/jobs" });
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      const fields = res
        .json()
        .error.details.map((d: { field: string }) => d.field)
        .sort();
      expect(fields).toEqual(
        [
          "applicationRate",
          "areaAcres",
          "crop",
          "droneModel",
          "fieldName",
          "pilotName",
          "productName",
          "scheduledDate",
        ].sort(),
      );
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });

    it.each([["null"], ["[]"], ['"text"'], ["42"]])(
      "rejects the non-object JSON body %s and creates nothing",
      async (payload) => {
        const res = await raw({ "content-type": "application/json" }, payload);
        expect(res.statusCode).toBe(422);
        expect(res.json().error.code).toBe("VALIDATION_ERROR");
        expect(await app.prisma.sprayJob.count()).toBe(0);
      },
    );

    it("documents behavior: text/plain body is parsed as a string -> 422 (not 415) and creates nothing", async () => {
      const res = await raw({ "content-type": "text/plain" }, JSON.stringify(validPayload()));
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });
  });

  describe("missing reference data", () => {
    it("returns 422 with a detail on crop when the crop row does not exist", async () => {
      await app.prisma.crop.deleteMany({ where: { name: "Corn" } });
      const res = await post(validPayload({ crop: "Corn" }));
      expect(res.statusCode).toBe(422);
      expect(res.json().error.code).toBe("VALIDATION_ERROR");
      expect(fieldsOf(res)).toEqual(["crop"]);
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });

    it("returns 422 with a detail on droneModel when the drone row does not exist", async () => {
      await app.prisma.droneModel.deleteMany({ where: { code: "T40" } });
      const res = await post(validPayload({ droneModel: "T40" }));
      expect(res.statusCode).toBe(422);
      expect(fieldsOf(res)).toEqual(["droneModel"]);
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });

    it("returns details for both when no reference data exists", async () => {
      await resetDatabase(app.prisma);
      const res = await post(validPayload());
      expect(res.statusCode).toBe(422);
      expect(fieldsOf(res).sort()).toEqual(["crop", "droneModel"]);
      expect(await app.prisma.sprayJob.count()).toBe(0);
    });
  });
});
