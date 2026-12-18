import type { JobStatus } from "./constants";
import { JobNotEditableError } from "./errors";

/**
 * COMPLETED jobs are read-only; PLANNED and IN_PROGRESS jobs can be edited.
 * Deletion is always allowed and is not governed by this rule.
 */
export function canEdit(status: JobStatus): boolean {
  return status !== "COMPLETED";
}

/** Throws JobNotEditableError when the job is COMPLETED. */
export function assertCanEdit(job: { status: JobStatus }): void {
  if (!canEdit(job.status)) throw new JobNotEditableError(job.status);
}
