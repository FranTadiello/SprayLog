import { describe, expect, it } from "vitest";
import { assertSeedJobsReachable, JOBS, type SeedJob } from "../../prisma/seed-jobs.js";

const job = (overrides: Partial<SeedJob>): SeedJob => ({ ...JOBS[0]!, ...overrides });

describe("seed jobs", () => {
  it("every shipped job could exist under the wind rules", () => {
    expect(() => assertSeedJobsReachable(JOBS)).not.toThrow();
  });

  it("accepts a PLANNED job with no wind", () => {
    expect(() => assertSeedJobsReachable([job({ status: "PLANNED", windMph: null })])).not.toThrow();
  });

  it.each([
    ["IN_PROGRESS", null],
    ["IN_PROGRESS", 15],
    ["COMPLETED", null],
    ["COMPLETED", 20],
  ] as const)("rejects a %s job with wind %s", (status, windMph) => {
    expect(() => assertSeedJobsReachable([job({ fieldName: "Bad Field", status, windMph })])).toThrow(
      /Seed job "Bad Field" .* is not reachable/,
    );
  });
});
