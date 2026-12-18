import { describe, expect, it } from "vitest";
import { toJobDto } from "../../src/modules/jobs/jobs.mapper.js";
import type { JobWithRelations } from "../../src/modules/jobs/jobs.types.js";

const row = (overrides: Record<string, unknown> = {}): JobWithRelations =>
  ({
    id: 7,
    fieldName: "North 40",
    cropId: 1,
    productName: "Glyphosate",
    applicationRate: 2.5,
    areaAcres: 100,
    droneModelId: 3,
    pilotName: "Jane Doe",
    scheduledDate: new Date("2026-12-22T00:00:00.000Z"),
    windMph: 5,
    status: "PLANNED",
    createdAt: new Date("2026-12-01T10:20:30.123Z"),
    updatedAt: new Date("2026-12-02T11:21:31.456Z"),
    crop: { id: 1, name: "Corn" },
    droneModel: { id: 3, code: "T25", name: "Agras T25", tankGal: 5.3 },
    ...overrides,
  }) as unknown as JobWithRelations;

describe("toJobDto", () => {
  it("builds exactly the DTO keys", () => {
    expect(Object.keys(toJobDto(row())).sort()).toEqual(
      [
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
      ].sort(),
    );
  });

  it("maps plain fields, crop name and drone object", () => {
    expect(toJobDto(row())).toMatchObject({
      id: 7,
      fieldName: "North 40",
      crop: "Corn",
      productName: "Glyphosate",
      pilotName: "Jane Doe",
      droneModel: { code: "T25", name: "Agras T25", tankGal: 5.3 },
      applicationRate: 2.5,
      areaAcres: 100,
      status: "PLANNED",
      windMph: 5,
    });
  });

  it("does not leak the drone id", () => {
    expect(Object.keys(toJobDto(row()).droneModel).sort()).toEqual(["code", "name", "tankGal"]);
  });

  it("computes the summary (2.5 x 100 on a 5.3 gal tank)", () => {
    expect(toJobDto(row())).toMatchObject({
      totalGal: 250,
      tankLoads: 48,
      highWind: false,
      canComplete: true,
      alert: null,
    });
  });

  it.each([
    ["2026-12-22T00:00:00.000Z", "2026-12-22"],
    ["2026-12-31T00:00:00.000Z", "2026-12-31"],
    ["2027-01-01T00:00:00.000Z", "2027-01-01"],
    ["2028-02-29T00:00:00.000Z", "2028-02-29"],
  ])("formats UTC-midnight %s as %s", (iso, expected) => {
    expect(toJobDto(row({ scheduledDate: new Date(iso) })).scheduledDate).toBe(expected);
  });

  it("formats the date from UTC, independent of the process timezone", () => {
    const original = process.env.TZ;
    try {
      for (const tz of ["America/Sao_Paulo", "Pacific/Auckland", "UTC"]) {
        process.env.TZ = tz;
        expect(toJobDto(row({ scheduledDate: new Date("2026-12-31T00:00:00.000Z") })).scheduledDate).toBe(
          "2026-12-31",
        );
      }
    } finally {
      if (original === undefined) delete process.env.TZ;
      else process.env.TZ = original;
    }
  });

  it("sets the alert only when wind is high", () => {
    expect(toJobDto(row({ windMph: 9.99 })).alert).toBeNull();
    const high = toJobDto(row({ windMph: 10 }));
    expect(high.highWind).toBe(true);
    expect(high.alert).toBe("High wind, drift risk");
    expect(high.canComplete).toBe(true);
  });

  it("wind 15 is high and blocks completion", () => {
    expect(toJobDto(row({ windMph: 15 }))).toMatchObject({ highWind: true, canComplete: false });
  });

  it("windMph null stays null: no alert, cannot complete", () => {
    expect(toJobDto(row({ windMph: null }))).toMatchObject({
      windMph: null,
      highWind: false,
      canComplete: false,
      alert: null,
    });
  });

  it("windMph 0 stays 0 (not treated as missing)", () => {
    expect(toJobDto(row({ windMph: 0 }))).toMatchObject({ windMph: 0, canComplete: true, highWind: false });
  });

  it("serialises createdAt and updatedAt as ISO strings", () => {
    const dto = toJobDto(row());
    expect(dto.createdAt).toBe("2026-12-01T10:20:30.123Z");
    expect(dto.updatedAt).toBe("2026-12-02T11:21:31.456Z");
  });

  it("gives exactly 2 loads for an exact multiple of the tank", () => {
    const dto = toJobDto(
      row({
        applicationRate: 2,
        areaAcres: 10.5,
        droneModel: { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 },
      }),
    );
    expect(dto).toMatchObject({ totalGal: 21, tankLoads: 2 });
  });
});
