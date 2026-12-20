import { advanceJobSchema, canAdvanceWithWind, ADVANCE_BLOCK_WIND_MPH } from "@spraylog/shared";
import { ApiError, type JobDto } from "@/api";
import { EMPTY_JOB_FORM_VALUES, formValuesToInput, toFriendlyMessage } from "./jobForm";

/** Which confirmation the Advance button opens. */
export type AdvanceKind = "start" | "start-with-wind" | "complete" | "complete-with-wind";

export interface AdvanceAction {
  kind: AdvanceKind;
  label: string;
  /** Saved wind rules the step out: the button is disabled and the "Advance blocked" alert explains why. */
  blocked: boolean;
}

/**
 * What the job's next step looks like in the UI, from the DTO flags (`canAdvance`, `windMph`); the rules
 * themselves live in the API and `@spraylog/shared`. `null` once COMPLETED: nothing follows.
 */
export function describeAdvance(job: JobDto): AdvanceAction | null {
  if (job.status === "COMPLETED") return null;
  const noWind = job.windMph === null;
  const starting = job.status === "PLANNED";
  const step = starting ? "start" : "complete";
  return {
    kind: noWind ? `${step}-with-wind` : step,
    label: starting ? "Start job" : "Mark as Completed",
    blocked: !noWind && !job.canAdvance,
  };
}

export type WindEntry =
  { ok: true; windMph: number } | { ok: false; reason: "required" | "invalid" | "blocked"; message: string };

/** Checks the wind typed into the advance modal with the same rules as the form field, plus the 15 mph block. */
export function checkAdvanceWind(text: string): WindEntry {
  const { windMph } = formValuesToInput({ ...EMPTY_JOB_FORM_VALUES, windMph: text });
  if (windMph === undefined) return { ok: false, reason: "required", message: "Wind speed is required." };
  const parsed = advanceJobSchema.safeParse({ windMph });
  if (!parsed.success || typeof windMph !== "number") {
    const issue = parsed.success ? undefined : parsed.error.issues[0];
    return {
      ok: false,
      reason: "invalid",
      message: toFriendlyMessage("windMph", issue ?? { code: "custom", message: "" }),
    };
  }
  if (!canAdvanceWithWind(windMph)) {
    return {
      ok: false,
      reason: "blocked",
      message: `Wind must be below ${ADVANCE_BLOCK_WIND_MPH} mph.`,
    };
  }
  return { ok: true, windMph };
}

export const ADVANCE_FAILED_MESSAGE = "Couldn’t update the job. Check your connection and try again.";
export const ADVANCE_CONFLICT_MESSAGE =
  "This job changed while you were working. It was refreshed with its latest status; check it and try again.";

/** One sentence for the modal: the API's own words for rule failures, friendly copy for conflicts and outages. */
export function describeAdvanceError(error: unknown): string {
  if (!(error instanceof ApiError)) return ADVANCE_FAILED_MESSAGE;
  if (error.status === 409) return ADVANCE_CONFLICT_MESSAGE;
  const hasRealMessage = !error.isNetworkError && error.code !== "UNKNOWN_ERROR";
  return hasRealMessage ? error.message : ADVANCE_FAILED_MESSAGE;
}
