import { describe, expect, it } from "vitest";
import { canAdvanceWithWind, isHighWind } from "../wind";

describe("isHighWind (alert at >= 10 mph)", () => {
  it.each([
    [0, false],
    [9.99, false],
    [10, true],
    [10.01, true],
    [14.99, true],
    [15, true],
    [15.01, true],
    [100, true],
  ])("wind %s -> %s", (wind, expected) => {
    expect(isHighWind(wind)).toBe(expected);
  });

  it("is false when wind is undefined or null (not recorded)", () => {
    expect(isHighWind(undefined)).toBe(false);
    expect(isHighWind(null)).toBe(false);
    expect(isHighWind()).toBe(false);
  });

  it("is false for NaN", () => {
    expect(isHighWind(NaN)).toBe(false);
  });
});

describe("canAdvanceWithWind (allowed only when wind is recorded and < 15 mph)", () => {
  it.each([
    [0, true],
    [9.99, true],
    [10, true],
    [10.01, true],
    [14.99, true],
    [15, false],
    [15.01, false],
    [40, false],
  ])("wind %s -> %s", (wind, expected) => {
    expect(canAdvanceWithWind(wind)).toBe(expected);
  });

  it("is false when wind is undefined or null (wind is required)", () => {
    expect(canAdvanceWithWind(undefined)).toBe(false);
    expect(canAdvanceWithWind(null)).toBe(false);
    expect(canAdvanceWithWind()).toBe(false);
  });

  it("is false for NaN and Infinity", () => {
    expect(canAdvanceWithWind(NaN)).toBe(false);
    expect(canAdvanceWithWind(Infinity)).toBe(false);
  });
});
