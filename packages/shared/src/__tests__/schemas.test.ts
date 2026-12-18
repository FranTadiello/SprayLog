import { describe, expect, expectTypeOf, it } from "vitest";
import {
  advanceJobSchema,
  createJobSchema,
  jobStatusSchema,
  listJobsQuerySchema,
  updateJobSchema,
  type AdvanceJobInput,
  type UpdateJobInput,
} from "../schemas";

const valid = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate 4L",
  pilotName: "Jane Doe",
  droneModel: "T50",
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-22",
};

const create = (overrides: Record<string, unknown>) =>
  createJobSchema.safeParse({ ...valid, ...overrides });

/** Message of the first issue, or undefined when parsing succeeded. */
const firstMessage = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? undefined : r.error?.issues[0]?.message;

describe("createJobSchema", () => {
  it("accepts a valid job without wind", () => {
    const r = createJobSchema.safeParse(valid);
    expect(r.success).toBe(true);
  });

  it("accepts wind as a number, 0 or null", () => {
    expect(create({ windMph: 7.5 }).success).toBe(true);
    expect(create({ windMph: 0 }).success).toBe(true);
    expect(create({ windMph: null }).success).toBe(true);
  });

  describe("fieldName length (2..80, trimmed)", () => {
    it.each([
      [0, false],
      [1, false],
      [2, true],
      [80, true],
      [81, false],
    ])("%s chars -> valid=%s", (len, ok) => {
      expect(create({ fieldName: "a".repeat(len) }).success).toBe(ok);
    });

    it("trims surrounding spaces before validating length", () => {
      const r = create({ fieldName: "  North 40  " });
      expect(r.success && r.data.fieldName).toBe("North 40");
      expect(create({ fieldName: " a " }).success).toBe(false);
      expect(create({ fieldName: "     " }).success).toBe(false);
    });

    it("rejects a non-string and a missing name", () => {
      expect(create({ fieldName: 123 }).success).toBe(false);
      const { fieldName: _omit, ...rest } = valid;
      expect(createJobSchema.safeParse(rest).success).toBe(false);
    });
  });

  describe.each([
    ["productName", "Product name", 120],
    ["pilotName", "Pilot name", 80],
  ] as const)("%s (required text, trimmed, max %s)", (key, label, max) => {
    it("rejects a missing value with a clear message", () => {
      const { [key]: _omit, ...rest } = valid;
      const r = createJobSchema.safeParse(rest);
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe(`${label} is required.`);
    });

    it("rejects an empty string", () => {
      const r = create({ [key]: "" });
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe(`${label} is required.`);
    });

    it("rejects a whitespace-only string", () => {
      expect(create({ [key]: "   \t " }).success).toBe(false);
    });

    it("trims the output", () => {
      const r = create({ [key]: "  Some Value  " });
      expect(r.success && r.data[key]).toBe("Some Value");
    });

    it(`accepts exactly ${max} chars and rejects ${max + 1}`, () => {
      expect(create({ [key]: "a".repeat(max) }).success).toBe(true);
      const r = create({ [key]: "a".repeat(max + 1) });
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe(`${label} must be at most ${max} characters.`);
    });

    it("rejects a number", () => {
      const r = create({ [key]: 123 });
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe(`${label} must be text.`);
    });

    it("update schema accepts it alone and rejects an empty string", () => {
      expect(updateJobSchema.safeParse({ [key]: "Value" }).success).toBe(true);
      expect(updateJobSchema.safeParse({ [key]: "" }).success).toBe(false);
      expect(updateJobSchema.safeParse({ [key]: "  " }).success).toBe(false);
      expect(updateJobSchema.safeParse({ [key]: "a".repeat(max + 1) }).success).toBe(false);
    });
  });

  describe("applicationRate (> 0 and <= 10)", () => {
    it.each([
      [0, false],
      [-1, false],
      [0.01, true],
      [10, true],
      [10.01, false],
    ])("rate %s -> valid=%s", (rate, ok) => {
      expect(create({ applicationRate: rate }).success).toBe(ok);
    });

    it("rejects numeric strings and NaN", () => {
      expect(create({ applicationRate: "2.5" }).success).toBe(false);
      expect(create({ applicationRate: NaN }).success).toBe(false);
    });
  });

  describe("areaAcres (> 0 and <= 2000)", () => {
    it.each([
      [0, false],
      [-5, false],
      [0.01, true],
      [2000, true],
      [2000.01, false],
    ])("area %s -> valid=%s", (area, ok) => {
      expect(create({ areaAcres: area }).success).toBe(ok);
    });
  });

  describe("windMph (>= 0, optional, nullable)", () => {
    it("rejects negative wind", () => {
      const r = create({ windMph: -0.01 });
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe("Wind speed cannot be negative.");
    });

    it("rejects a non-numeric wind", () => {
      expect(create({ windMph: "5" }).success).toBe(false);
    });
  });

  describe("crop and droneModel", () => {
    it.each(["Corn", "Soybeans", "Wheat", "Pasture", "Other"])("accepts crop %s", (c) => {
      expect(create({ crop: c }).success).toBe(true);
    });

    it.each(["corn", "Rice", "", null])("rejects invalid crop %s", (c) => {
      expect(create({ crop: c }).success).toBe(false);
    });

    it.each(["T50", "T40", "T25"])("accepts drone %s", (d) => {
      expect(create({ droneModel: d }).success).toBe(true);
    });

    it.each(["T30", "t50", "", null])("rejects invalid drone %s", (d) => {
      expect(create({ droneModel: d }).success).toBe(false);
    });
  });

  describe("scheduledDate (YYYY-MM-DD, real calendar date)", () => {
    it.each(["2026-12-22", "2028-02-29", "2026-01-01"])("accepts %s", (d) => {
      expect(create({ scheduledDate: d }).success).toBe(true);
    });

    it.each([
      "2026-13-01",
      "2026-02-30",
      "2027-02-29",
      "2026-00-10",
      "22/12/2026",
      "2026-12-22T00:00:00Z",
      "2026-1-5",
      "",
      "not-a-date",
    ])("rejects %j", (d) => {
      expect(create({ scheduledDate: d }).success).toBe(false);
    });

    it("rejects a Date object (must be a string)", () => {
      expect(create({ scheduledDate: new Date("2026-12-22") }).success).toBe(false);
    });
  });

  it("reports every failing field at once", () => {
    const r = createJobSchema.safeParse({});
    expect(r.success).toBe(false);
    if (!r.success) {
      const paths = r.error.issues.map((i) => i.path[0]);
      expect(paths).toEqual(
        expect.arrayContaining([
          "fieldName",
          "crop",
          "productName",
          "pilotName",
          "droneModel",
          "applicationRate",
          "areaAcres",
          "scheduledDate",
        ]),
      );
    }
  });
});

describe("updateJobSchema", () => {
  it("rejects an empty body", () => {
    const r = updateJobSchema.safeParse({});
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("At least one field must be provided.");
  });

  it("accepts a single field", () => {
    expect(updateJobSchema.safeParse({ fieldName: "East Quarter" }).success).toBe(true);
  });

  it.each([
    ["fieldName", "East Quarter"],
    ["crop", "Soybeans"],
    ["productName", "x"],
    ["pilotName", "John Roe"],
    ["droneModel", "T50"],
    ["applicationRate", 3],
    ["areaAcres", 10],
    ["scheduledDate", "2026-12-30"],
    ["windMph", 4],
  ])("accepts %s alone", (key, value) => {
    expect(updateJobSchema.safeParse({ [key]: value }).success).toBe(true);
  });

  it("accepts wind as a number or null (clearing the wind)", () => {
    expect(updateJobSchema.safeParse({ windMph: 3 }).success).toBe(true);
    expect(updateJobSchema.safeParse({ windMph: 0 }).success).toBe(true);
    expect(updateJobSchema.safeParse({ windMph: null }).success).toBe(true);
  });

  it("accepts a full body", () => {
    expect(updateJobSchema.safeParse({ ...valid, windMph: 5 }).success).toBe(true);
  });

  it("applies the same limits as create", () => {
    expect(updateJobSchema.safeParse({ fieldName: "a" }).success).toBe(false);
    expect(updateJobSchema.safeParse({ fieldName: "a".repeat(81) }).success).toBe(false);
    expect(updateJobSchema.safeParse({ applicationRate: 0 }).success).toBe(false);
    expect(updateJobSchema.safeParse({ applicationRate: 10.01 }).success).toBe(false);
    expect(updateJobSchema.safeParse({ areaAcres: 2000.01 }).success).toBe(false);
    expect(updateJobSchema.safeParse({ windMph: -1 }).success).toBe(false);
    expect(updateJobSchema.safeParse({ crop: "Rice" }).success).toBe(false);
    expect(updateJobSchema.safeParse({ droneModel: "T30" }).success).toBe(false);
    expect(updateJobSchema.safeParse({ scheduledDate: "2026-02-30" }).success).toBe(false);
  });

  it.each(["PLANNED", "IN_PROGRESS", "COMPLETED", "DONE"])("rejects status %s (status is not editable)", (status) => {
    const r = updateJobSchema.safeParse({ status });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("Status cannot be changed here; use the advance endpoint.");
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(["status"]);
  });

  it("rejects status even alongside valid fields", () => {
    const r = updateJobSchema.safeParse({ productName: "x", status: "COMPLETED" });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("Status cannot be changed here; use the advance endpoint.");
  });

  it("tolerates other unknown keys (stripped), like create", () => {
    const r = updateJobSchema.safeParse({ productName: "x", junk: 1 });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ productName: "x" });
  });

  it("rejects non-object bodies", () => {
    expect(updateJobSchema.safeParse(null).success).toBe(false);
    expect(updateJobSchema.safeParse("x").success).toBe(false);
  });

  it("rejects undefined-only bodies with an empty issue path", () => {
    for (const body of [{ fieldName: undefined }, { windMph: undefined }]) {
      const r = updateJobSchema.safeParse(body);
      expect(r.success).toBe(false);
      expect(firstMessage(r)).toBe("At least one field must be provided.");
      if (!r.success) expect(r.error.issues[0]?.path).toEqual([]);
    }
  });

  it("counts windMph: null as provided", () => {
    expect(updateJobSchema.safeParse({ windMph: null }).success).toBe(true);
  });

  it("has no status in the inferred type", () => {
    expectTypeOf<UpdateJobInput>().not.toHaveProperty("status");
    expectTypeOf<UpdateJobInput>().toHaveProperty("windMph");
  });
});

describe("advanceJobSchema", () => {
  const STATUS_MSG = "Status cannot be set here; the next step is chosen by the server.";

  it("accepts an empty body (a missing body is parsed as {} by the controller)", () => {
    const r = advanceJobSchema.safeParse({});
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({});
    // Controller contract: advanceJobSchema.parse(req.body ?? {})
    const body: unknown = undefined;
    expect(advanceJobSchema.parse(body ?? {})).toEqual({});
  });

  it.each([0, 9.99, 14.99, 15, 100])("accepts windMph %s (blocking >= 15 is assertCanAdvance's job)", (w) => {
    const r = advanceJobSchema.safeParse({ windMph: w });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ windMph: w });
  });

  it("rejects negative wind with the exact message", () => {
    const r = advanceJobSchema.safeParse({ windMph: -0.01 });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("Wind speed cannot be negative.");
  });

  it.each(["10", true, [], {}])("rejects non-number windMph %j", (w) => {
    const r = advanceJobSchema.safeParse({ windMph: w });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("Wind speed must be a number.");
  });

  it("rejects windMph: null (clearing wind is PATCH's job)", () => {
    const r = advanceJobSchema.safeParse({ windMph: null });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe("Wind speed must be a number.");
  });

  it("treats windMph: undefined like absent", () => {
    expect(advanceJobSchema.safeParse({ windMph: undefined }).success).toBe(true);
  });

  it.each(["IN_PROGRESS", "COMPLETED", "nope"])("rejects status %s on path ['status']", (status) => {
    const r = advanceJobSchema.safeParse({ status });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe(STATUS_MSG);
    if (!r.success) expect(r.error.issues[0]?.path).toEqual(["status"]);
  });

  it("rejects status even alongside a valid windMph", () => {
    const r = advanceJobSchema.safeParse({ windMph: 12, status: "COMPLETED" });
    expect(r.success).toBe(false);
    expect(firstMessage(r)).toBe(STATUS_MSG);
  });

  it("strips unknown keys silently", () => {
    const r = advanceJobSchema.safeParse({ windMph: 5, junk: 1 });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toEqual({ windMph: 5 });
  });

  it.each([null, [], "text", 42])("rejects non-object body %j", (body) => {
    expect(advanceJobSchema.safeParse(body).success).toBe(false);
  });

  it("has optional windMph and no status in the inferred type", () => {
    expectTypeOf<AdvanceJobInput>().toEqualTypeOf<{ windMph?: number | undefined }>();
    expectTypeOf<AdvanceJobInput>().not.toHaveProperty("status");
  });
});

describe("jobStatusSchema", () => {
  it.each(["PLANNED", "IN_PROGRESS", "COMPLETED"])("accepts %s", (s) => {
    expect(jobStatusSchema.safeParse(s).success).toBe(true);
  });

  it.each(["planned", "DONE", "", null, 1])("rejects %j", (s) => {
    expect(jobStatusSchema.safeParse(s).success).toBe(false);
  });
});

describe("listJobsQuerySchema", () => {
  it("accepts no filter", () => {
    expect(listJobsQuerySchema.safeParse({}).success).toBe(true);
  });

  it("accepts a valid status filter", () => {
    const r = listJobsQuerySchema.safeParse({ status: "COMPLETED" });
    expect(r.success && r.data.status).toBe("COMPLETED");
  });

  it("rejects an invalid status filter", () => {
    expect(listJobsQuerySchema.safeParse({ status: "DONE" }).success).toBe(false);
  });
});
