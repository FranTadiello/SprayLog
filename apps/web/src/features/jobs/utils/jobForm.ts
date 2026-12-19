import { createJobSchema, FIELD_LIMITS, type CreateJobInput } from "@spraylog/shared";
import { z } from "zod";

/** Everything the form holds is a string: that is what inputs give us and it lets us report bad text. */
export interface JobFormValues {
  fieldName: string;
  crop: string;
  productName: string;
  applicationRate: string;
  areaAcres: string;
  droneModel: string;
  pilotName: string;
  scheduledDate: string;
  windMph: string;
}

export type JobFormField = keyof JobFormValues;

export const EMPTY_JOB_FORM_VALUES: JobFormValues = {
  fieldName: "",
  crop: "",
  productName: "",
  applicationRate: "",
  areaAcres: "",
  droneModel: "",
  pilotName: "",
  scheduledDate: "",
  windMph: "",
};

/** Visual / tab order; the Error Summary lists invalid fields in this order. */
export const JOB_FORM_FIELD_ORDER: readonly JobFormField[] = [
  "fieldName",
  "crop",
  "productName",
  "applicationRate",
  "areaAcres",
  "droneModel",
  "pilotName",
  "scheduledDate",
  "windMph",
];

export const JOB_FORM_FIELD_LABELS: Record<JobFormField, string> = {
  fieldName: "Field name",
  crop: "Crop",
  productName: "Product name",
  applicationRate: "Application rate",
  areaAcres: "Area",
  droneModel: "Drone model",
  pilotName: "Pilot name",
  scheduledDate: "Scheduled date",
  windMph: "Wind speed",
};

export function isJobFormField(name: string): name is JobFormField {
  return (JOB_FORM_FIELD_ORDER as readonly string[]).includes(name);
}

/** Plain decimal with '.', optional sign. No comma, exponent, hex or "Infinity". */
const DECIMAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** '' → undefined (missing); valid decimal → number; anything else → NaN (the schema reports it). */
function parseNumber(text: string): number | undefined {
  const value = text.trim();
  if (value === "") return undefined;
  return DECIMAL.test(value) ? Number(value) : Number.NaN;
}

function parseText(text: string): string | undefined {
  const value = text.trim();
  return value === "" ? undefined : value;
}

/** What goes into `createJobSchema`: required fields may be missing and numbers may be NaN. */
export type JobFormPayload = { [K in keyof CreateJobInput]?: CreateJobInput[K] | undefined };

interface MapperOptions {
  /** An empty wind field becomes `null` ("clear it", used when editing) instead of being omitted. */
  clearEmptyWind?: boolean;
}

/** Pure mapper: trims text, '' → undefined, numbers via Number, empty wind → omitted (or null when clearing). */
export function formValuesToInput(
  values: JobFormValues,
  { clearEmptyWind = false }: MapperOptions = {},
): JobFormPayload {
  const windMph = parseNumber(values.windMph);
  return {
    fieldName: parseText(values.fieldName),
    crop: parseText(values.crop) as CreateJobInput["crop"],
    productName: parseText(values.productName),
    applicationRate: parseNumber(values.applicationRate),
    areaAcres: parseNumber(values.areaAcres),
    droneModel: parseText(values.droneModel),
    pilotName: parseText(values.pilotName),
    scheduledDate: parseText(values.scheduledDate),
    ...(windMph !== undefined ? { windMph } : clearEmptyWind ? { windMph: null } : {}),
  };
}

const formatLimit = (value: number) => value.toLocaleString("en-US");

type FriendlyIssue = Pick<z.ZodIssue, "code" | "message">;

/**
 * Maps a shared-schema issue to the Figma (user-style) copy. The RULES stay in `@spraylog/shared`
 * (limits come from FIELD_LIMITS); only the wording lives here. Unknown fields or codes keep the
 * shared message.
 */
export function toFriendlyMessage(field: string, issue: FriendlyIssue): string {
  const { fieldName, productName, pilotName, applicationRate, areaAcres } = FIELD_LIMITS;
  const missing = issue.code === "invalid_type";

  switch (field) {
    case "fieldName":
      return missing ? "Field name is required." : `Field name must be ${fieldName.min}–${fieldName.max} characters.`;
    case "crop":
      return "Select a crop.";
    case "productName":
      return missing || issue.code === "too_small"
        ? "Product name is required."
        : `Product name must be ${productName.min}–${productName.max} characters.`;
    case "pilotName":
      return missing || issue.code === "too_small"
        ? "Pilot name is required."
        : `Pilot name must be ${pilotName.min}–${pilotName.max} characters.`;
    case "applicationRate":
      return `Enter a number greater than 0, up to ${formatLimit(applicationRate.max)}.`;
    case "areaAcres":
      return `Enter a number greater than 0, up to ${formatLimit(areaAcres.max)}.`;
    case "droneModel":
      return "Select a drone model.";
    case "scheduledDate":
      return missing ? "Select a date." : "Enter a valid date.";
    case "windMph":
      return "Enter a number, 0 or greater.";
    default:
      return issue.message;
  }
}

/**
 * Resolver schema: form strings in, `CreateJobInput` out. Validation is delegated to the shared
 * `createJobSchema`; its issues are re-worded with `toFriendlyMessage` and keep their paths.
 */
export function createJobFormSchema(options: MapperOptions = {}) {
  return z.custom<JobFormValues>().transform((values, ctx): CreateJobInput => {
    const result = createJobSchema.safeParse(formValuesToInput(values, options));
    if (result.success) return result.data;
    for (const issue of result.error.issues) {
      const field = String(issue.path[0] ?? "");
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: issue.path, message: toFriendlyMessage(field, issue) });
    }
    return z.NEVER;
  });
}

/** Create-mode schema: an empty wind is simply left out. */
export const jobFormSchema = createJobFormSchema();

/** "10.5 gal"; an em dash while no drone is chosen. */
export function formatTankSize(tankGal: number | undefined): string {
  return tankGal === undefined ? "—" : `${tankGal} gal`;
}
