import { ADVANCE_BLOCK_WIND_MPH, FIELD_LIMITS, HIGH_WIND_THRESHOLD_MPH } from "@spraylog/shared";
import { describe, expect, it } from "vitest";
import { JOB_FORM_HINTS } from "./jobFormHints";

describe("JOB_FORM_HINTS", () => {
  it("reads every number from the shared limits", () => {
    expect(JOB_FORM_HINTS.fieldName).toBe(`${FIELD_LIMITS.fieldName.min} to ${FIELD_LIMITS.fieldName.max} characters.`);
    expect(JOB_FORM_HINTS.productName).toBe(`Up to ${FIELD_LIMITS.productName.max} characters.`);
    expect(JOB_FORM_HINTS.pilotName).toBe(`Up to ${FIELD_LIMITS.pilotName.max} characters.`);
    expect(JOB_FORM_HINTS.applicationRate).toContain(String(FIELD_LIMITS.applicationRate.max));
    expect(JOB_FORM_HINTS.areaAcres).toContain("2,000");
    expect(JOB_FORM_HINTS.windMph).toContain(`${HIGH_WIND_THRESHOLD_MPH} mph or more`);
    expect(JOB_FORM_HINTS.windMph).toContain(`${ADVANCE_BLOCK_WIND_MPH} mph or more`);
  });

  it("has no hint for the selections (crop, drone model, date)", () => {
    expect(JOB_FORM_HINTS.crop).toBeUndefined();
    expect(JOB_FORM_HINTS.droneModel).toBeUndefined();
    expect(JOB_FORM_HINTS.scheduledDate).toBeUndefined();
  });
});
