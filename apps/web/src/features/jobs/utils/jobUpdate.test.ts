import type { CreateJobInput } from "@spraylog/shared";
import { describe, expect, it } from "vitest";
import { makeJob } from "@/test/jobFixtures";
import { buildUpdateInput, jobToFormValues } from "./jobUpdate";

const job = makeJob({
  id: 1,
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Sam Rivera",
  droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-16",
  windMph: 8,
});

const unchanged: CreateJobInput = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  pilotName: "Sam Rivera",
  droneModel: "T50",
  applicationRate: 2.5,
  areaAcres: 120,
  scheduledDate: "2026-12-16",
  windMph: 8,
};

describe("buildUpdateInput", () => {
  it("is empty when nothing changed", () => {
    expect(buildUpdateInput(job, unchanged)).toEqual({});
  });

  it("contains only the changed fields, with numbers as numbers, and never status", () => {
    const diff = buildUpdateInput(job, { ...unchanged, areaAcres: 150.5, droneModel: "T25", crop: "Wheat" });
    expect(diff).toEqual({ areaAcres: 150.5, droneModel: "T25", crop: "Wheat" });
    expect(diff).not.toHaveProperty("status");
  });

  it("sends null when the wind is cleared, nothing when it stays empty", () => {
    expect(buildUpdateInput(job, { ...unchanged, windMph: null })).toEqual({ windMph: null });
    const noWind = makeJob({ ...job, windMph: null });
    expect(buildUpdateInput(noWind, { ...unchanged, windMph: null })).toEqual({});
    expect(buildUpdateInput(noWind, { ...unchanged, windMph: 0 })).toEqual({ windMph: 0 });
  });
});

describe("jobToFormValues", () => {
  it("gives text for every input: drone by code, wind '' when null", () => {
    expect(jobToFormValues(makeJob({ ...job, windMph: null }))).toEqual({
      fieldName: "North 40",
      crop: "Corn",
      productName: "Glyphosate",
      applicationRate: "2.5",
      areaAcres: "120",
      droneModel: "T50",
      pilotName: "Sam Rivera",
      scheduledDate: "2026-12-16",
      windMph: "",
    });
  });
});
