import { ADVANCE_BLOCK_WIND_MPH, FIELD_LIMITS, HIGH_WIND_THRESHOLD_MPH } from "@spraylog/shared";
import type { JobFormField } from "./jobForm";

const formatNumber = (value: number) => value.toLocaleString("en-US");

/**
 * The rule of each text or number field, shown under it before the user types. Every number is read from
 * the shared limits (the same ones the validation uses), so a hint cannot disagree with the rule.
 * Crop, drone model and date are required selections: their label already says so.
 */
export const JOB_FORM_HINTS: Partial<Record<JobFormField, string>> = {
  fieldName: `${FIELD_LIMITS.fieldName.min} to ${FIELD_LIMITS.fieldName.max} characters.`,
  productName: `Up to ${FIELD_LIMITS.productName.max} characters.`,
  applicationRate: `More than 0, up to ${formatNumber(FIELD_LIMITS.applicationRate.max)} gal/acre.`,
  areaAcres: `More than 0, up to ${formatNumber(FIELD_LIMITS.areaAcres.max)} acres.`,
  pilotName: `Up to ${FIELD_LIMITS.pilotName.max} characters.`,
  windMph: `${FIELD_LIMITS.windMph.min} mph or more. ${HIGH_WIND_THRESHOLD_MPH} mph or more shows a drift alert. ${ADVANCE_BLOCK_WIND_MPH} mph or more blocks starting and completing a job.`,
};
