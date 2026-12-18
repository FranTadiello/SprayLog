import { describe, expect, it } from "vitest";
import type { JobStatus } from "../constants";
import {
  DomainError,
  InvalidStatusTransitionError,
  JobNotEditableError,
  WindRequiredError,
  WindTooHighError,
} from "../errors";
import { assertCanEdit, canEdit } from "../editing";

describe("canEdit", () => {
  it.each<[JobStatus, boolean]>([
    ["PLANNED", true],
    ["IN_PROGRESS", true],
    ["COMPLETED", false],
  ])("%s -> %s", (status, expected) => {
    expect(canEdit(status)).toBe(expected);
  });
});

describe("assertCanEdit", () => {
  it.each<JobStatus>(["PLANNED", "IN_PROGRESS"])("does not throw for %s", (status) => {
    expect(() => assertCanEdit({ status })).not.toThrow();
  });

  it("throws JobNotEditableError for COMPLETED", () => {
    let caught: unknown;
    try {
      assertCanEdit({ status: "COMPLETED" });
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(JobNotEditableError);
    expect(caught).toBeInstanceOf(DomainError);
    const err = caught as JobNotEditableError;
    expect(err.code).toBe("JOB_NOT_EDITABLE");
    expect(err.status).toBe("COMPLETED");
    expect(err.name).toBe("JobNotEditableError");
    expect(err.message).toBe("Completed jobs cannot be edited.");
  });

  it("is distinguishable from the other domain errors", () => {
    const err = new JobNotEditableError();
    expect(err).not.toBeInstanceOf(InvalidStatusTransitionError);
    expect(err).not.toBeInstanceOf(WindRequiredError);
    expect(err).not.toBeInstanceOf(WindTooHighError);
    const codes = [
      err.code,
      new InvalidStatusTransitionError("PLANNED", "COMPLETED").code,
      new WindRequiredError().code,
      new WindTooHighError(20).code,
    ];
    expect(new Set(codes).size).toBe(4);
  });
});
