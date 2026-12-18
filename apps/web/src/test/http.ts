import { vi } from "vitest";

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

/** Stubs global fetch; `make` runs per call so each call gets a fresh (readable) Response. */
export function stubFetch(make: () => Response | Promise<Response> = () => jsonResponse({})) {
  const fn = vi.fn(async (_url: string, _init?: RequestInit) => make());
  vi.stubGlobal("fetch", fn);
  return fn;
}

/** The [url, init] of the n-th fetch call. */
export function fetchCall(fn: ReturnType<typeof stubFetch>, n = 0): { url: string; init: RequestInit } {
  const call = fn.mock.calls[n];
  if (!call) throw new Error(`fetch call #${n} did not happen`);
  return { url: call[0], init: call[1] ?? {} };
}

export function headersOf(init: RequestInit): Record<string, string> {
  return { ...(init.headers as Record<string, string> | undefined) };
}
