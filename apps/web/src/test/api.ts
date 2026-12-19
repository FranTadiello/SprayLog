import { canCompleteWithWind, nextStatus } from "@spraylog/shared";
import type { JobDto } from "@/api";
import { vi } from "vitest";
import { jsonResponse } from "./http";
import { makeJob, sampleJobs } from "./jobFixtures";

export const CROP_NAMES = ["Corn", "Soybeans", "Wheat", "Pasture", "Other"] as const;

export const CROPS_FIXTURE = CROP_NAMES.map((name, index) => ({ id: index + 1, name }));

export const DRONES_FIXTURE = [
  { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 },
  { id: 2, code: "T40", name: "Agras T40", tankGal: 10.5 },
  { id: 3, code: "T25", name: "Agras T25", tankGal: 5.3 },
];

type Reply = Response | Promise<Response>;

export interface ApiHandlers {
  crops: () => Reply;
  droneModels: () => Reply;
  listJobs: () => Reply;
  /** Receives the numeric id of GET /api/jobs/:id. */
  getJob: (id: number) => Reply;
  /** Receives the parsed JSON body of POST /api/jobs. */
  createJob: (body: Record<string, unknown>) => Reply;
  /** Receives the numeric id and the parsed JSON body of PATCH /api/jobs/:id. */
  updateJob: (id: number, body: Record<string, unknown>) => Reply;
  /** Receives the numeric id and the parsed JSON body of POST /api/jobs/:id/advance. */
  advanceJob: (id: number, body: Record<string, unknown>) => Reply;
  /** Receives the numeric id of DELETE /api/jobs/:id; the default removes it from the default list answer. */
  deleteJob: (id: number) => Reply;
}

export interface PostedJob {
  url: string;
  init: RequestInit;
  body: Record<string, unknown>;
}

/** A promise you resolve from the test, to hold a response "pending" for as long as needed. */
export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

/**
 * Stubs global fetch with a tiny router for the endpoints the job form uses. Handlers are mutable
 * (`api.handlers.createJob = ...`) so a test can fail first and succeed on the retry.
 * Jobs created through the default POST handler show up in the default GET /api/jobs answer.
 */
export function stubApi(overrides: Partial<ApiHandlers> = {}) {
  const created: JobDto[] = [];
  const deletedIds = new Set<number>();
  const visible = () => [...sampleJobs(), ...created].filter((candidate) => !deletedIds.has(candidate.id));
  const handlers: ApiHandlers = {
    crops: () => jsonResponse(CROPS_FIXTURE),
    droneModels: () => jsonResponse(DRONES_FIXTURE),
    listJobs: () => jsonResponse(visible()),
    getJob: (id) => {
      const job = visible().find((candidate) => candidate.id === id);
      return job ? jsonResponse(job) : errorResponse(404, { code: "NOT_FOUND", message: "Job not found" });
    },
    createJob: (body) => {
      const job = makeJob({ id: 100 + created.length, ...(body as Partial<JobDto>) });
      created.push(job);
      return jsonResponse(job, 201);
    },
    updateJob: (id, body) => {
      const job = [...sampleJobs(), ...created].find((candidate) => candidate.id === id);
      return job
        ? jsonResponse({ ...job, ...body })
        : errorResponse(404, { code: "NOT_FOUND", message: "Job not found" });
    },
    advanceJob: (id, body) => {
      const job = [...sampleJobs(), ...created].find((candidate) => candidate.id === id);
      const status = job && nextStatus(job.status);
      if (!job || !status) return errorResponse(404, { code: "NOT_FOUND", message: "Job not found" });
      const windMph = typeof body.windMph === "number" ? body.windMph : job.windMph;
      return jsonResponse({ ...job, status, windMph, canComplete: canCompleteWithWind(windMph) });
    },
    deleteJob: (id) => {
      if (!visible().some((candidate) => candidate.id === id)) {
        return errorResponse(404, { code: "NOT_FOUND", message: `Job ${id} not found.` });
      }
      deletedIds.add(id);
      return new Response(null, { status: 204 });
    },
    ...overrides,
  };

  const fetchMock = vi.fn(async (url: string, init?: RequestInit): Promise<Response> => {
    const method = init?.method ?? "GET";
    const path = url.split("?")[0];
    if (method === "GET" && path === "/api/crops") return handlers.crops();
    if (method === "GET" && path === "/api/drone-models") return handlers.droneModels();
    if (method === "GET" && path === "/api/jobs") return handlers.listJobs();
    const jobById = method === "GET" ? /^\/api\/jobs\/(\d+)$/.exec(path ?? "") : null;
    if (jobById) return handlers.getJob(Number(jobById[1]));
    if (method === "POST" && path === "/api/jobs") {
      return handlers.createJob(JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>);
    }
    const deleteById = method === "DELETE" ? /^\/api\/jobs\/(\d+)$/.exec(path ?? "") : null;
    if (deleteById) return handlers.deleteJob(Number(deleteById[1]));
    const patchById = method === "PATCH" ? /^\/api\/jobs\/(\d+)$/.exec(path ?? "") : null;
    const advanceById = method === "POST" ? /^\/api\/jobs\/(\d+)\/advance$/.exec(path ?? "") : null;
    if (advanceById) {
      return handlers.advanceJob(
        Number(advanceById[1]),
        JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      );
    }
    if (patchById) {
      return handlers.updateJob(
        Number(patchById[1]),
        JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      );
    }
    throw new Error(`Unexpected request in test: ${method} ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);

  const calls = (method: string, path: string) =>
    fetchMock.mock.calls.filter(([url, init]) => (init?.method ?? "GET") === method && url.split("?")[0] === path);

  return {
    fetchMock,
    handlers,
    created,
    /** Every POST /api/jobs so far, with its parsed body. */
    posts: (): PostedJob[] =>
      calls("POST", "/api/jobs").map(([url, init]) => ({
        url,
        init: init ?? {},
        body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
      })),
    /** Every PATCH /api/jobs/:id so far, with its parsed body. */
    patches: (): PostedJob[] =>
      fetchMock.mock.calls
        .filter(([url, init]) => init?.method === "PATCH" && /^\/api\/jobs\/\d+$/.test(url.split("?")[0] ?? ""))
        .map(([url, init]) => ({
          url,
          init: init ?? {},
          body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
        })),
    /** Every POST /api/jobs/:id/advance so far, with its parsed body. */
    advances: (): PostedJob[] =>
      fetchMock.mock.calls
        .filter(([url, init]) => init?.method === "POST" && /^\/api\/jobs\/\d+\/advance$/.test(url.split("?")[0] ?? ""))
        .map(([url, init]) => ({
          url,
          init: init ?? {},
          body: JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>,
        })),
    /** Ids of every DELETE /api/jobs/:id so far. */
    deletes: (): number[] =>
      fetchMock.mock.calls
        .filter(([url, init]) => init?.method === "DELETE" && /^\/api\/jobs\/\d+$/.test(url.split("?")[0] ?? ""))
        .map(([url]) => Number(/(\d+)$/.exec(url)?.[1])),
    count: (method: string, path: string) => calls(method, path).length,
  };
}

export type ApiStub = ReturnType<typeof stubApi>;

/** A JSON error body like the API's: `{ error: { code, message, details? } }`. */
export function errorResponse(
  status: number,
  error: { code: string; message: string; details?: { field: string; message: string }[] },
): Response {
  return jsonResponse({ error }, status);
}
