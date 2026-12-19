import { describe, expect, it } from "vitest";
import {
  EMPTY_JOB_FORM_VALUES,
  formValuesToInput,
  formatTankSize,
  jobFormSchema,
  toFriendlyMessage,
  type JobFormField,
  type JobFormValues,
} from "./jobForm";

const valid: JobFormValues = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  applicationRate: "2.5",
  areaAcres: "120",
  droneModel: "T50",
  pilotName: "Sam Rivera",
  scheduledDate: "2026-12-16",
  windMph: "",
};

const withValues = (patch: Partial<JobFormValues>): JobFormValues => ({ ...valid, ...patch });

/** field → friendly message (or undefined when valid) for the given patch. */
function messages(patch: Partial<JobFormValues>): Partial<Record<JobFormField, string>> {
  const result = jobFormSchema.safeParse(withValues(patch));
  if (result.success) return {};
  return Object.fromEntries(result.error.issues.map((issue) => [issue.path[0], issue.message]));
}

describe("formValuesToInput", () => {
  it("trims text, parses numbers and omits an empty wind", () => {
    const input = formValuesToInput(withValues({ fieldName: "  North 40  ", applicationRate: " 2.5 " }));
    expect(input).toEqual({
      fieldName: "North 40",
      crop: "Corn",
      productName: "Glyphosate",
      applicationRate: 2.5,
      areaAcres: 120,
      droneModel: "T50",
      pilotName: "Sam Rivera",
      scheduledDate: "2026-12-16",
    });
    expect("windMph" in input).toBe(false);
  });

  it("turns empty and blank strings into undefined", () => {
    const input = formValuesToInput(EMPTY_JOB_FORM_VALUES);
    expect(Object.values(input).every((v) => v === undefined)).toBe(true);
    expect(formValuesToInput(withValues({ fieldName: "   " })).fieldName).toBeUndefined();
  });

  it("keeps wind 0 and sends null for an empty wind only when clearing", () => {
    expect(formValuesToInput(withValues({ windMph: "0" })).windMph).toBe(0);
    expect(formValuesToInput(withValues({ windMph: "7.5" })).windMph).toBe(7.5);
    expect(formValuesToInput(withValues({ windMph: "" }), { clearEmptyWind: true }).windMph).toBeNull();
  });

  it("maps text that is not a plain decimal to NaN so the schema can reject it", () => {
    for (const text of ["abc", "1,5", "1e1", "0x10", "Infinity", "1.2.3", "-"]) {
      expect(formValuesToInput(withValues({ areaAcres: text })).areaAcres).toBeNaN();
    }
    expect(formValuesToInput(withValues({ areaAcres: ".5" })).areaAcres).toBe(0.5);
    expect(formValuesToInput(withValues({ areaAcres: "5." })).areaAcres).toBe(5);
  });
});

describe("jobFormSchema", () => {
  it("accepts a complete valid form and returns the typed input", () => {
    const result = jobFormSchema.safeParse(withValues({ windMph: "12" }));
    expect(result.success).toBe(true);
    if (result.success) expect(result.data).toMatchObject({ applicationRate: 2.5, areaAcres: 120, windMph: 12 });
  });

  it("reports every field of an empty form in friendly copy", () => {
    expect(messages(EMPTY_JOB_FORM_VALUES)).toEqual({
      fieldName: "Field name is required.",
      crop: "Select a crop.",
      productName: "Product name is required.",
      applicationRate: "Enter a number greater than 0, up to 10.",
      areaAcres: "Enter a number greater than 0, up to 2,000.",
      droneModel: "Select a drone model.",
      pilotName: "Pilot name is required.",
      scheduledDate: "Select a date.",
    });
  });

  describe("field name", () => {
    it.each([
      [" ", false],
      ["A", false],
      ["AB", true],
      ["a".repeat(81), false],
    ])("%j valid=%s", (fieldName, ok) => {
      const result = messages({ fieldName }).fieldName;
      expect(result === undefined).toBe(ok);
    });

    it("uses the Figma copy for a length problem", () => {
      expect(messages({ fieldName: "A" }).fieldName).toBe("Field name must be 2–80 characters.");
      expect(messages({ fieldName: "a".repeat(81) }).fieldName).toBe("Field name must be 2–80 characters.");
    });
  });

  describe("application rate", () => {
    it.each([
      ["0", false],
      ["abc", false],
      ["2,5", false],
      ["10.01", false],
      ["10", true],
    ])("%j valid=%s", (applicationRate, ok) => {
      expect(messages({ applicationRate }).applicationRate === undefined).toBe(ok);
    });

    it("uses the Figma copy", () => {
      expect(messages({ applicationRate: "12" }).applicationRate).toBe("Enter a number greater than 0, up to 10.");
    });
  });

  describe("area", () => {
    it.each([
      ["", false],
      ["2000.5", false],
      ["2000", true],
    ])("%j valid=%s", (areaAcres, ok) => {
      expect(messages({ areaAcres }).areaAcres === undefined).toBe(ok);
    });

    it("formats the limit with a thousands separator", () => {
      expect(messages({ areaAcres: "2000.5" }).areaAcres).toBe("Enter a number greater than 0, up to 2,000.");
    });
  });

  describe("wind speed (optional)", () => {
    it.each([
      ["", true],
      ["0", true],
      ["-0.1", false],
      ["5,5", false],
    ])("%j valid=%s", (windMph, ok) => {
      expect(messages({ windMph }).windMph === undefined).toBe(ok);
    });

    it("uses one copy for every wind problem", () => {
      expect(messages({ windMph: "-0.1" }).windMph).toBe("Enter a number, 0 or greater.");
    });
  });

  it("validates select and text fields", () => {
    expect(messages({ crop: "Rice" }).crop).toBe("Select a crop.");
    expect(messages({ droneModel: "T99" }).droneModel).toBe("Select a drone model.");
    expect(messages({ productName: " " }).productName).toBe("Product name is required.");
    expect(messages({ productName: "p".repeat(121) }).productName).toBe("Product name must be 1–120 characters.");
    expect(messages({ pilotName: "" }).pilotName).toBe("Pilot name is required.");
    expect(messages({ pilotName: "p".repeat(81) }).pilotName).toBe("Pilot name must be 1–80 characters.");
    expect(messages({ scheduledDate: "" }).scheduledDate).toBe("Select a date.");
    expect(messages({ scheduledDate: "2026-02-30" }).scheduledDate).toBe("Enter a valid date.");
  });
});

describe("toFriendlyMessage", () => {
  it("falls back to the shared message for unknown fields", () => {
    expect(toFriendlyMessage("status", { code: "custom", message: "Nope." })).toBe("Nope.");
  });

  it("distinguishes missing from out-of-range for text fields", () => {
    expect(toFriendlyMessage("fieldName", { code: "invalid_type", message: "x" })).toBe("Field name is required.");
    expect(toFriendlyMessage("fieldName", { code: "too_big", message: "x" })).toBe(
      "Field name must be 2–80 characters.",
    );
  });
});

describe("formatTankSize", () => {
  it("shows gallons or an em dash", () => {
    expect(formatTankSize(10.5)).toBe("10.5 gal");
    expect(formatTankSize(5.3)).toBe("5.3 gal");
    expect(formatTankSize(undefined)).toBe("—");
  });
});
