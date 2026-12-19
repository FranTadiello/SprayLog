import { ApiError, NETWORK_ERROR } from "./ApiError";
import type { ApiErrorDetail } from "./types";

export const API_BASE = "/api";

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** JSON body. The Content-Type header is only sent when this is defined. */
  body?: unknown;
  query?: Record<string, string | undefined>;
  signal?: AbortSignal;
}

interface ErrorBody {
  error?: { code?: string; message?: string; details?: ApiErrorDetail[] };
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== "") params.set(key, value);
  }
  const qs = params.toString();
  return `${API_BASE}${path}${qs ? `?${qs}` : ""}`;
}

async function parseJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, query, signal } = options;
  const init: RequestInit = { method, headers: { Accept: "application/json" } };
  if (signal) init.signal = signal;
  if (body !== undefined) {
    init.headers = { ...init.headers, "Content-Type": "application/json" };
    init.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, query), init);
  } catch (error) {
    // A cancelled request (e.g. TanStack Query unmounting a query) is not a network failure.
    if (isAbortError(error)) throw error;
    throw new ApiError({
      status: 0,
      code: NETWORK_ERROR,
      message: "Could not reach the server. Check your connection and try again.",
    });
  }

  const data = await parseJson(response);

  if (!response.ok) {
    const error = (data as ErrorBody | undefined)?.error;
    throw new ApiError({
      status: response.status,
      code: error?.code ?? "UNKNOWN_ERROR",
      message: error?.message ?? `Request failed (${response.status})`,
      ...(error?.details ? { details: error.details } : {}),
    });
  }

  return data as T;
}
