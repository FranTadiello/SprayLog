import { ApiError } from "@/api";

/** True for the API's 404 (missing or deleted resource). */
export const isNotFoundError = (error: unknown): boolean => error instanceof ApiError && error.status === 404;
