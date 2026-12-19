import { ApiError } from "@/api";

/**
 * The message the API itself sent (it has an error code), for showing under a generic failure title.
 * Connectivity failures and generic fallbacks like "Request failed (502)" give `undefined`: the default copy covers them.
 */
export const apiErrorDetail = (error: unknown): string | undefined =>
  error instanceof ApiError && !error.isNetworkError && error.code !== "UNKNOWN_ERROR" ? error.message : undefined;
