import type { ApiErrorDetail } from "./types";

export const NETWORK_ERROR = "NETWORK_ERROR";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ApiErrorDetail[];

  constructor(init: { status: number; code: string; message: string; details?: ApiErrorDetail[] }) {
    super(init.message);
    this.name = "ApiError";
    this.status = init.status;
    this.code = init.code;
    if (init.details) this.details = init.details;
  }

  get isNetworkError(): boolean {
    return this.code === NETWORK_ERROR;
  }
}
