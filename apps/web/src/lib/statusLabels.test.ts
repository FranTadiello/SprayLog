import { describe, expect, it } from "vitest";
import { isJobStatus, STATUS_LABELS } from "./statusLabels";

describe("status labels", () => {
  it("labels every status and validates values", () => {
    expect(STATUS_LABELS).toEqual({ PLANNED: "Planned", IN_PROGRESS: "In Progress", COMPLETED: "Completed" });
    expect(isJobStatus("IN_PROGRESS")).toBe(true);
    expect(isJobStatus("ALL")).toBe(false);
    expect(isJobStatus(null)).toBe(false);
  });
});
