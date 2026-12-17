import { describe, expect, it } from "vitest";
import { calcTankLoads, calcTotalGal, round2 } from "../calculations";

describe("round2", () => {
  it.each([
    [1.004, 1],
    [1.005, 1.01],
    [1.006, 1.01],
    [2.675, 2.68],
    [0.125, 0.13],
    [0, 0],
    [300, 300],
    [256.5, 256.5],
  ])("round2(%s) = %s (half-up)", (input, expected) => {
    expect(round2(input)).toBe(expected);
  });

  it("ignores float noise: 0.1 * 3 -> 0.3", () => {
    expect(0.1 * 3).not.toBe(0.3); // sanity check on the noise itself
    expect(round2(0.1 * 3)).toBe(0.3);
  });

  it("rounds negatives half away from zero", () => {
    expect(round2(-2.675)).toBe(-2.68);
    expect(round2(-1.004)).toBe(-1);
  });

  it.each([NaN, Infinity, -Infinity])("rejects non-finite value %s", (v) => {
    expect(() => round2(v)).toThrow(RangeError);
  });
});

describe("calcTotalGal", () => {
  it.each([
    [2.5, 120, 300],
    [3, 85.5, 256.5],
    [4, 52.25, 209],
    [2, 300, 600],
    [2.25, 160, 360],
    [1.5, 240, 360],
  ])("rate %s x area %s = %s gal", (rate, acres, expected) => {
    expect(calcTotalGal(rate, acres)).toBe(expected);
  });

  it("rounds to 2 decimals", () => {
    expect(calcTotalGal(0.333, 1)).toBe(0.33);
    expect(calcTotalGal(0.1, 0.3)).toBe(0.03);
  });

  it("handles float noise in the product (0.1 * 3 = 0.3)", () => {
    expect(calcTotalGal(0.1, 3)).toBe(0.3);
  });

  it("handles the schema maximums (10 gal/acre x 2000 acres)", () => {
    expect(calcTotalGal(10, 2000)).toBe(20000);
  });

  it.each([
    [0, 10],
    [-1, 10],
    [10, 0],
    [10, -0.5],
    [NaN, 10],
    [10, Infinity],
  ])("throws for rate %s, area %s", (rate, acres) => {
    expect(() => calcTotalGal(rate, acres)).toThrow(RangeError);
  });
});

describe("calcTankLoads", () => {
  it("returns exactly 1 when total equals one tank", () => {
    expect(calcTankLoads(10.5, 10.5)).toBe(1);
  });

  it("rounds up as soon as the total exceeds one tank", () => {
    expect(calcTankLoads(10.51, 10.5)).toBe(2);
  });

  it("returns 3 loads for 15.9 gal in a 5.3 gal tank", () => {
    expect(calcTankLoads(15.9, 5.3)).toBe(3);
  });

  it("does not add a load at exact multiples hit by float noise (4.2 / 1.4)", () => {
    expect(Math.ceil(4.2 / 1.4)).toBe(4); // sanity check: naive ceil is wrong
    expect(calcTankLoads(4.2, 1.4)).toBe(3);
    expect(calcTankLoads(21.3, 7.1)).toBe(3);
  });

  it("returns exact multiples of the tank without rounding up", () => {
    expect(calcTankLoads(21, 10.5)).toBe(2);
    expect(calcTankLoads(105, 10.5)).toBe(10);
  });

  it("returns 1 for any positive total smaller than a tank", () => {
    expect(calcTankLoads(0.01, 10.5)).toBe(1);
    expect(calcTankLoads(10.49, 10.5)).toBe(1);
  });

  it.each([
    [300, 10.5, 29],
    [256.5, 10.5, 25],
    [600, 5.3, 114],
    [360, 10.5, 35],
    [209, 10.5, 20],
    [360, 5.3, 68],
  ])("total %s gal with %s gal tank = %s loads", (total, tank, expected) => {
    expect(calcTankLoads(total, tank)).toBe(expected);
  });

  it.each([
    [0, 10.5],
    [-5, 10.5],
    [10, 0],
    [10, -10.5],
    [NaN, 10.5],
    [10, NaN],
  ])("throws for total %s, tank %s", (total, tank) => {
    expect(() => calcTankLoads(total, tank)).toThrow(RangeError);
  });
});
