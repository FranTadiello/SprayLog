import { ApiError } from "@/api";
import { isJobFormField, type JobFormField } from "./jobForm";

export interface ServerFieldError {
  field: JobFormField;
  message: string;
}

export interface SaveErrorInfo {
  /** Errors the API tied to a form field (server copy as is). */
  fieldErrors: ServerFieldError[];
  /** A message for the Error Summary when nothing (or not everything) maps to a field. */
  formError?: string;
}

export const SAVE_FAILED_MESSAGE = "Couldn't save the job. Check your connection and try again.";

/** Turns a failed save into field errors (422 details) and/or one friendly summary message. */
export function describeSaveError(error: unknown): SaveErrorInfo {
  if (!(error instanceof ApiError)) return { fieldErrors: [], formError: SAVE_FAILED_MESSAGE };

  if (error.status === 422 && error.details?.length) {
    const fieldErrors: ServerFieldError[] = [];
    const seen = new Set<string>();
    const unmapped: string[] = [];
    for (const { field, message } of error.details) {
      if (isJobFormField(field)) {
        if (!seen.has(field)) fieldErrors.push({ field, message });
        seen.add(field);
      } else {
        if (!unmapped.includes(message)) unmapped.push(message);
      }
    }
    return { fieldErrors, ...(unmapped.length ? { formError: unmapped.join(" ") } : {}) };
  }

  const hasRealMessage = !error.isNetworkError && error.code !== "UNKNOWN_ERROR";
  return { fieldErrors: [], formError: hasRealMessage ? error.message : SAVE_FAILED_MESSAGE };
}
