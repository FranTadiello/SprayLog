import type { CreateJobInput, UpdateJobInput } from "@spraylog/shared";
import type { JobDto } from "@/api";
import type { JobFormValues } from "./jobForm";

/** The edit form's starting values: numbers as text, no wind as '', the drone by code, the crop by name. */
export function jobToFormValues(job: JobDto): JobFormValues {
  return {
    fieldName: job.fieldName,
    crop: job.crop,
    productName: job.productName,
    applicationRate: String(job.applicationRate),
    areaAcres: String(job.areaAcres),
    droneModel: job.droneModel.code,
    pilotName: job.pilotName,
    scheduledDate: job.scheduledDate,
    windMph: job.windMph === null ? "" : String(job.windMph),
  };
}

/**
 * The PATCH body: only the fields whose value differs from the loaded job. An emptied wind is `null` ("clear it").
 * `status` is never part of it (it only moves through the advance endpoint). `{}` means nothing changed.
 */
export function buildUpdateInput(job: JobDto, input: CreateJobInput): UpdateJobInput {
  const diff: UpdateJobInput = {};
  if (input.fieldName !== job.fieldName) diff.fieldName = input.fieldName;
  if (input.crop !== job.crop) diff.crop = input.crop;
  if (input.productName !== job.productName) diff.productName = input.productName;
  if (input.applicationRate !== job.applicationRate) diff.applicationRate = input.applicationRate;
  if (input.areaAcres !== job.areaAcres) diff.areaAcres = input.areaAcres;
  if (input.droneModel !== job.droneModel.code) diff.droneModel = input.droneModel;
  if (input.pilotName !== job.pilotName) diff.pilotName = input.pilotName;
  if (input.scheduledDate !== job.scheduledDate) diff.scheduledDate = input.scheduledDate;
  const windMph = input.windMph ?? null;
  if (windMph !== job.windMph) diff.windMph = windMph;
  return diff;
}
