import { describe, expect, it } from "vitest";
import { DRONE_MODELS } from "../constants";
import { buildJobSummary } from "../job-summary";

const tank = (code: string) => DRONE_MODELS.find((d) => d.code === code)!.tankGal;

describe("buildJobSummary: seed jobs", () => {
  it.each([
    {
      name: "North 40 (T50, wind not recorded)",
      input: { applicationRate: 2.5, areaAcres: 120, tankGal: tank("T50"), windMph: null },
      expected: { totalGal: 300, tankLoads: 29, highWind: false, canComplete: false },
    },
    {
      name: "River Bottom (T40, wind 6)",
      input: { applicationRate: 3, areaAcres: 85.5, tankGal: tank("T40"), windMph: 6 },
      expected: { totalGal: 256.5, tankLoads: 25, highWind: false, canComplete: true },
    },
    {
      name: "Hilltop Pasture (T25, wind 8)",
      input: { applicationRate: 2, areaAcres: 300, tankGal: tank("T25"), windMph: 8 },
      expected: { totalGal: 600, tankLoads: 114, highWind: false, canComplete: true },
    },
    {
      name: "East Quarter (T50, wind 11.5: high wind but can still complete)",
      input: { applicationRate: 2.25, areaAcres: 160, tankGal: tank("T50"), windMph: 11.5 },
      expected: { totalGal: 360, tankLoads: 35, highWind: true, canComplete: true },
    },
    {
      name: "Creek Side (T40, wind 6.5)",
      input: { applicationRate: 4, areaAcres: 52.25, tankGal: tank("T40"), windMph: 6.5 },
      expected: { totalGal: 209, tankLoads: 20, highWind: false, canComplete: true },
    },
    {
      name: "South Field (T25, wind 12: high wind but can still complete)",
      input: { applicationRate: 1.5, areaAcres: 240, tankGal: tank("T25"), windMph: 12 },
      expected: { totalGal: 360, tankLoads: 68, highWind: true, canComplete: true },
    },
  ])("$name", ({ input, expected }) => {
    expect(buildJobSummary(input)).toEqual(expected);
  });
});

describe("buildJobSummary: wind edge cases", () => {
  const base = { applicationRate: 2, areaAcres: 10, tankGal: 10.5 };

  it.each([
    [9.99, false, true],
    [10, true, true],
    [14.99, true, true],
    [15, true, false],
    [15.01, true, false],
  ])("wind %s -> highWind=%s, canComplete=%s", (windMph, highWind, canComplete) => {
    expect(buildJobSummary({ ...base, windMph })).toMatchObject({ highWind, canComplete });
  });

  it("treats a missing wind as no alert and not completable", () => {
    expect(buildJobSummary(base)).toMatchObject({ highWind: false, canComplete: false });
  });
});

describe("buildJobSummary: invalid input", () => {
  it("throws for zero or negative rate/area", () => {
    expect(() => buildJobSummary({ applicationRate: 0, areaAcres: 10, tankGal: 10.5 })).toThrow(RangeError);
    expect(() => buildJobSummary({ applicationRate: 2, areaAcres: -1, tankGal: 10.5 })).toThrow(RangeError);
  });

  it("throws for a zero tank", () => {
    expect(() => buildJobSummary({ applicationRate: 2, areaAcres: 10, tankGal: 0 })).toThrow(RangeError);
  });
});
