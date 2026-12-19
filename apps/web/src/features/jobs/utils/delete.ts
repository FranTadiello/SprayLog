import { ApiError } from "@/api";

export const DELETE_FAILED_MESSAGE = "Couldn’t delete the job. Check your connection and try again.";

/** One sentence for the modal: the API's own words for rule failures, friendly copy for conflicts and outages. */
export function describeDeleteError(error: unknown): string {
  if (!(error instanceof ApiError)) return DELETE_FAILED_MESSAGE;
  const hasRealMessage = !error.isNetworkError && error.code !== "UNKNOWN_ERROR" && error.status < 500;
  return hasRealMessage ? error.message : DELETE_FAILED_MESSAGE;
}
