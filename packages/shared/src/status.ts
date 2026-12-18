import { JOB_STATUSES, type JobStatus } from "./constants";
import { InvalidStatusTransitionError, WindRequiredError, WindTooHighError } from "./errors";
import { canCompleteWithWind } from "./wind";

/** Next status in the lifecycle, or null when already COMPLETED. */
export function nextStatus(status: JobStatus): JobStatus | null {
  const idx = JOB_STATUSES.indexOf(status);
  if (idx === -1) return null;
  return JOB_STATUSES[idx + 1] ?? null;
}

/** Strictly one step forward; no skipping, no going back, no staying. */
export function canAdvance(from: JobStatus, to: JobStatus): boolean {
  return nextStatus(from) === to;
}

/**
 * Validates moving `job` to `to`. Throws InvalidStatusTransitionError for
 * illegal moves; for COMPLETED also throws WindRequiredError (wind missing)
 * or WindTooHighError (wind >= 15 mph).
 * `windMph` is the wind that will be on the job after the update.
 */
export function assertCanAdvance(
  job: { status: JobStatus },
  to: JobStatus,
  windMph?: number | null,
): void {
  if (!canAdvance(job.status, to)) {
    throw new InvalidStatusTransitionError(job.status, to);
  }
  if (to === "COMPLETED") {
    if (windMph === undefined || windMph === null) throw new WindRequiredError();
    if (!canCompleteWithWind(windMph)) throw new WindTooHighError(windMph);
  }
}


/**
 * Wind to use when advancing a job: the wind sent in the request body when
 * defined (0 is a value, not "missing"), otherwise the stored wind
 * (null -> undefined).
 */
export function resolveEffectiveWind(
  storedWindMph: number | null | undefined,
  bodyWindMph: number | undefined,
): number | undefined {
  return bodyWindMph ?? storedWindMph ?? undefined;
}
