import { z } from "zod";
import { CROPS, DRONE_CODES, FIELD_LIMITS, JOB_STATUSES } from "./constants";

const num = (label: string) =>
  z.number({
    required_error: `${label} is required.`,
    invalid_type_error: `${label} must be a number.`,
  });

export const jobStatusSchema = z.enum(JOB_STATUSES, {
  errorMap: () => ({ message: `Status must be one of: ${JOB_STATUSES.join(", ")}.` }),
});

const fieldName = z
  .string({ required_error: "Field name is required.", invalid_type_error: "Field name must be text." })
  .trim()
  .min(FIELD_LIMITS.fieldName.min, `Field name must be at least ${FIELD_LIMITS.fieldName.min} characters.`)
  .max(FIELD_LIMITS.fieldName.max, `Field name must be at most ${FIELD_LIMITS.fieldName.max} characters.`);

const productName = z
  .string({ required_error: "Product name is required.", invalid_type_error: "Product name must be text." })
  .trim()
  .min(FIELD_LIMITS.productName.min, "Product name is required.")
  .max(FIELD_LIMITS.productName.max, `Product name must be at most ${FIELD_LIMITS.productName.max} characters.`);

const pilotName = z
  .string({ required_error: "Pilot name is required.", invalid_type_error: "Pilot name must be text." })
  .trim()
  .min(FIELD_LIMITS.pilotName.min, "Pilot name is required.")
  .max(FIELD_LIMITS.pilotName.max, `Pilot name must be at most ${FIELD_LIMITS.pilotName.max} characters.`);

const crop = z.enum(CROPS, {
  errorMap: () => ({ message: `Crop must be one of: ${CROPS.join(", ")}.` }),
});

const droneModel = z.enum(DRONE_CODES as [string, ...string[]], {
  errorMap: () => ({ message: `Drone model must be one of: ${DRONE_CODES.join(", ")}.` }),
});

const applicationRate = num("Application rate")
  .gt(0, "Application rate must be greater than 0.")
  .max(
    FIELD_LIMITS.applicationRate.max,
    `Application rate must be at most ${FIELD_LIMITS.applicationRate.max} gal/acre.`,
  );

const areaAcres = num("Area")
  .gt(0, "Area must be greater than 0.")
  .max(FIELD_LIMITS.areaAcres.max, `Area must be at most ${FIELD_LIMITS.areaAcres.max} acres.`);

const windMph = num("Wind speed").min(FIELD_LIMITS.windMph.min, "Wind speed cannot be negative.");

const scheduledDate = z
  .string({ required_error: "Scheduled date is required.", invalid_type_error: "Scheduled date must be text." })
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Scheduled date must be in YYYY-MM-DD format.")
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, "Scheduled date must be a valid calendar date.");

export const createJobSchema = z.object({
  fieldName,
  crop,
  productName,
  pilotName,
  droneModel,
  applicationRate,
  areaAcres,
  scheduledDate,
  windMph: windMph.nullish(),
});

/**
 * Partial update (PATCH). Status is NOT editable here: it only moves through the
 * advance endpoint (assertCanAdvance), so a body carrying `status` is rejected
 * with an issue on path ["status"]. Other unknown keys are stripped, like in
 * createJobSchema.
 *
 * At least one field must have a value other than `undefined` (`windMph: null`
 * counts: it clears the wind). The "at least one field" issue has an empty path.
 */
const updateJobFields = z
  .object({
    fieldName,
    crop,
    productName,
    pilotName,
    droneModel,
    applicationRate,
    areaAcres,
    scheduledDate,
    windMph: windMph.nullable(),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), "At least one field must be provided.");

export const updateJobSchema = z
  .unknown()
  .superRefine((v, ctx) => {
    if (typeof v === "object" && v !== null && (v as { status?: unknown }).status !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message: "Status cannot be changed here; use the advance endpoint.",
      });
    }
  })
  .pipe(updateJobFields);

/**
 * Body of POST /api/jobs/:id/advance. The whole body is optional: the API
 * controller calls `advanceJobSchema.parse(req.body ?? {})`, so a missing body
 * is equivalent to `{}`. (The schema itself does not accept `undefined`, like
 * the other schemas.)
 *
 * - `windMph` (optional, >= 0): wind read by the operator right now. The
 *   effective wind is chosen by `resolveEffectiveWind`; the 15 mph blocking
 *   rule is NOT checked here, assertCanAdvance does that.
 * - `windMph: null` is REJECTED ("Wind speed must be a number."): null means
 *   "clear the wind", which makes no sense when advancing; use PATCH for that.
 * - `status` is REJECTED on path ["status"]: the client never chooses the
 *   target status, the server does.
 * - Other unknown keys are stripped silently, like in createJobSchema.
 */
const advanceJobFields = z.object({
  windMph: windMph.optional(),
});

export const advanceJobSchema = z
  .unknown()
  .superRefine((v, ctx) => {
    if (typeof v === "object" && v !== null && (v as { status?: unknown }).status !== undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["status"],
        message: "Status cannot be set here; the next step is chosen by the server.",
      });
    }
  })
  .pipe(advanceJobFields);

export const listJobsQuerySchema = z.object({
  status: jobStatusSchema.optional(),
});

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type AdvanceJobInput = z.infer<typeof advanceJobSchema>;
export type ListJobsQuery = z.infer<typeof listJobsQuerySchema>;
