/**
 * Floating-point noise strategy
 * -----------------------------
 * Binary floats make products like 0.1 * 3 (0.30000000000000004) or
 * 2.675 * 100 (267.49999999999994) land just off the true decimal value.
 * `round2` first snaps the scaled value to 15 significant digits
 * (`toPrecision(15)`), which removes representation noise (doubles carry
 * ~15-17 digits) without changing real values, and only then rounds
 * half away from zero. So round2(2.675) === 2.68 and round2(0.1 * 3) === 0.3.
 *
 * `calcTankLoads` divides and snaps the quotient to 12 significant digits
 * before `ceil`, so 15.9 / 5.3 (= 3.0000000000000004) is 3 loads, not 4.
 */

function assertFinite(value: number, name: string): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new RangeError(`${name} must be a finite number (received ${String(value)}).`);
  }
}

function assertPositive(value: number, name: string): void {
  assertFinite(value, name);
  if (value <= 0) {
    throw new RangeError(`${name} must be greater than 0 (received ${value}).`);
  }
}

/** Rounds to 2 decimal places, half away from zero, ignoring float noise. */
export function round2(value: number): number {
  assertFinite(value, "value");
  const scaled = Number((Math.abs(value) * 100).toPrecision(15));
  const rounded = Math.round(scaled) / 100;
  return value < 0 ? -rounded : rounded;
}

/** Total product in gallons: round2(rate * area). */
export function calcTotalGal(rate: number, acres: number): number {
  assertPositive(rate, "applicationRate");
  assertPositive(acres, "areaAcres");
  return round2(rate * acres);
}

/** Number of full or partial tank loads: ceil(totalGal / tankGal). */
export function calcTankLoads(totalGal: number, tankGal: number): number {
  assertPositive(totalGal, "totalGal");
  assertPositive(tankGal, "tankGal");
  const ratio = Number((totalGal / tankGal).toPrecision(12));
  return Math.ceil(ratio);
}
