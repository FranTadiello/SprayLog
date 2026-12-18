import { describe, expect, it } from "vitest";
import { JOB_STATUSES, type JobStatus } from "../constants";
import {
  DomainError,
  InvalidStatusTransitionError,
  WindRequiredError,
  WindTooHighError,
} from "../errors";
import { assertCanAdvance, canAdvance, nextStatus, resolveEffectiveWind } from "../status";

describe("nextStatus", () => {
  it("PLANNED -> IN_PROGRESS", () => expect(nextStatus("PLANNED")).toBe("IN_PROGRESS"));
  it("IN_PROGRESS -> COMPLETED", () => expect(nextStatus("IN_PROGRESS")).toBe("COMPLETED"));
  it("COMPLETED has no next status", () => expect(nextStatus("COMPLETED")).toBeNull());
  it("returns null for an unknown status", () => {
    expect(nextStatus("BOGUS" as JobStatus)).toBeNull();
  });
});

describe("canAdvance: all 9 from/to pairs", () => {
  const valid = new Set(["PLANNED->IN_PROGRESS", "IN_PROGRESS->COMPLETED"]);
  const pairs = JOB_STATUSES.flatMap((from) => JOB_STATUSES.map((to) => [from, to] as const));

  it("covers exactly 9 pairs", () => {
    expect(pairs).toHaveLength(9);
  });

  it.each(pairs)("%s -> %s", (from, to) => {
    expect(canAdvance(from, to)).toBe(valid.has(`${from}->${to}`));
  });
});

describe("assertCanAdvance", () => {
  it("allows PLANNED -> IN_PROGRESS with or without wind", () => {
    expect(() => assertCanAdvance({ status: "PLANNED" }, "IN_PROGRESS")).not.toThrow();
    expect(() => assertCanAdvance({ status: "PLANNED" }, "IN_PROGRESS", null)).not.toThrow();
    expect(() => assertCanAdvance({ status: "PLANNED" }, "IN_PROGRESS", 30)).not.toThrow();
  });

  it("allows IN_PROGRESS -> COMPLETED with wind below 15", () => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", 0)).not.toThrow();
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", 12)).not.toThrow();
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", 14.99)).not.toThrow();
  });

  it.each([undefined, null])("requires wind to complete (wind = %s)", (wind) => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", wind)).toThrow(
      WindRequiredError,
    );
  });

  it("requires wind to complete when the argument is omitted", () => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED")).toThrow(WindRequiredError);
  });

  it.each([15, 15.01, 30])("blocks completion when wind is %s (>= 15)", (wind) => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", wind)).toThrow(
      WindTooHighError,
    );
  });

  it("treats wind = 0 as recorded (not missing)", () => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", 0)).not.toThrow();
  });

  it("rejects skipping PLANNED -> COMPLETED, even with valid wind", () => {
    expect(() => assertCanAdvance({ status: "PLANNED" }, "COMPLETED", 5)).toThrow(
      InvalidStatusTransitionError,
    );
  });

  it("rejects going back, staying, and leaving COMPLETED", () => {
    expect(() => assertCanAdvance({ status: "IN_PROGRESS" }, "PLANNED")).toThrow(
      InvalidStatusTransitionError,
    );
    expect(() => assertCanAdvance({ status: "PLANNED" }, "PLANNED")).toThrow(
      InvalidStatusTransitionError,
    );
    expect(() => assertCanAdvance({ status: "COMPLETED" }, "COMPLETED", 5)).toThrow(
      InvalidStatusTransitionError,
    );
    expect(() => assertCanAdvance({ status: "COMPLETED" }, "IN_PROGRESS")).toThrow(
      InvalidStatusTransitionError,
    );
  });

  it("checks the transition before the wind rule", () => {
    expect(() => assertCanAdvance({ status: "PLANNED" }, "COMPLETED", 99)).toThrow(
      InvalidStatusTransitionError,
    );
  });
});

describe("domain errors", () => {
  function capture(fn: () => void): DomainError {
    try {
      fn();
    } catch (e) {
      return e as DomainError;
    }
    throw new Error("expected function to throw");
  }

  it("InvalidStatusTransitionError carries code, from and to", () => {
    const e = capture(() => assertCanAdvance({ status: "PLANNED" }, "COMPLETED", 5));
    expect(e).toBeInstanceOf(DomainError);
    expect(e).toBeInstanceOf(Error);
    expect(e.code).toBe("INVALID_STATUS_TRANSITION");
    expect(e.name).toBe("InvalidStatusTransitionError");
    expect(e).toMatchObject({ from: "PLANNED", to: "COMPLETED" });
    expect(e.message).toContain("PLANNED -> COMPLETED");
  });

  it("WindRequiredError has code WIND_REQUIRED", () => {
    const e = capture(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", null));
    expect(e).toBeInstanceOf(DomainError);
    expect(e.code).toBe("WIND_REQUIRED");
    expect(e.name).toBe("WindRequiredError");
  });

  it("WindTooHighError has code WIND_TOO_HIGH and the offending wind", () => {
    const e = capture(() => assertCanAdvance({ status: "IN_PROGRESS" }, "COMPLETED", 15));
    expect(e).toBeInstanceOf(DomainError);
    expect(e.code).toBe("WIND_TOO_HIGH");
    expect(e.name).toBe("WindTooHighError");
    expect(e).toMatchObject({ windMph: 15 });
    expect(e.message).toContain("15");
  });
});

describe("resolveEffectiveWind", () => {
  it("body wins over stored", () => expect(resolveEffectiveWind(12, 8)).toBe(8));
  it("uses stored when body is undefined", () => expect(resolveEffectiveWind(12, undefined)).toBe(12));
  it("null stored and no body -> undefined", () => expect(resolveEffectiveWind(null, undefined)).toBeUndefined());
  it("undefined stored and no body -> undefined", () => expect(resolveEffectiveWind(undefined, undefined)).toBeUndefined());
  it("body 0 wins over stored 12 (zero is a value)", () => expect(resolveEffectiveWind(12, 0)).toBe(0));
  it("stored 0 is kept when no body", () => expect(resolveEffectiveWind(0, undefined)).toBe(0));
  it("body used when nothing stored", () => expect(resolveEffectiveWind(null, 7)).toBe(7));
});
