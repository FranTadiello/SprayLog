// These tests FAIL on purpose: each one proves a bug in the teammate's `planJob` (see BUG_REPORT.md).
// Run them with `npm run test:bugs`. They are not part of `npm test`.
// The expected values come from the business rules of the challenge (section 2).
import { describe, expect, it } from "vitest";
import { planJob } from "./planJob";

describe("planJob bugs", () => {
  it("BUG-01 keeps 2 decimals in the total volume", () => {
    // 2.5 gal/acre x 3 acres = 7.5 gal (the code returns 8)
    expect(planJob(2.5, 3, "T50").totalGal).toBe(7.5);
  });

  it("BUG-02 rounds tank loads up, never down", () => {
    // 22 gal / 10.5 gal tank = 2.1 loads, so 3 loads are needed (the code returns 2)
    expect(planJob(2, 11, "T50").tankLoads).toBe(3);
  });

  it("BUG-03 counts tank loads from the exact total, not from the rounded one", () => {
    // 8.5 x 2.5 = 21.25 gal. Two tanks hold 21 gal, so a third load is needed (the code rounds 21.25 to 21)
    expect(planJob(8.5, 2.5, "T50").tankLoads).toBe(3);
  });

  it("BUG-04 shows the high wind alert at exactly 10 mph", () => {
    expect(planJob(2, 10, "T50", 10).highWind).toBe(true);
  });

  it("BUG-05 blocks completing a job at exactly 15 mph", () => {
    expect(planJob(2, 10, "T50", 15).canComplete).toBe(false);
  });

  it("BUG-06 does not allow completing a job with no wind reading", () => {
    expect(planJob(2, 10, "T50").canComplete).toBe(false);
  });

  describe("BUG-07 rejects invalid input", () => {
    it.each([
      ["rate of 0", () => planJob(0, 10, "T50")],
      ["rate above 10 gal/acre", () => planJob(11, 10, "T50")],
      ["negative rate", () => planJob(-2, 10, "T50")],
      ["area of 0", () => planJob(2, 0, "T50")],
      ["area above 2000 acres", () => planJob(2, 2001, "T50")],
      ["NaN area", () => planJob(2, Number.NaN, "T50")],
      ["negative wind", () => planJob(2, 10, "T50", -5)],
    ])("%s", (_name, call) => {
      expect(call).toThrow();
    });
  });

  it("BUG-08 rejects an unknown drone model instead of returning NaN", () => {
    // @ts-expect-error a value from outside the type, like a request body would send
    expect(() => planJob(2, 10, "T99")).toThrow();
  });
});
