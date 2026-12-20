import type { APIRequestContext } from "@playwright/test";
import type { CreateJobInput } from "@spraylog/shared";

/** The part of the API's JobDto the tests read. */
export interface Job {
  id: number;
  fieldName: string;
  status: "PLANNED" | "IN_PROGRESS" | "COMPLETED";
  windMph: number | null;
}

/** Builds a job body; every field has a valid default, so a test names only what it cares about. */
export function jobInput(name: string, overrides: Partial<CreateJobInput> = {}): CreateJobInput {
  return {
    fieldName: `E2E ${name} ${Date.now()}`,
    crop: "Corn",
    productName: "E2E product",
    pilotName: "E2E Pilot",
    droneModel: "T50",
    applicationRate: 2,
    areaAcres: 10,
    scheduledDate: "2026-12-30",
    ...overrides,
  };
}

export async function createJob(request: APIRequestContext, input: CreateJobInput): Promise<Job> {
  const response = await request.post("/api/jobs", { data: input });
  if (response.status() !== 201)
    throw new Error(`POST /api/jobs failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as Job;
}

export async function advanceJob(request: APIRequestContext, id: number, windMph?: number): Promise<Job> {
  const response = await request.post(`/api/jobs/${id}/advance`, { data: windMph === undefined ? {} : { windMph } });
  if (!response.ok()) throw new Error(`advance of job ${id} failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as Job;
}

export async function deleteJob(request: APIRequestContext, id: number): Promise<void> {
  await request.delete(`/api/jobs/${id}`); // 404 when the test already deleted it: nothing to clean
}

/** Partial update (PATCH); `windMph: null` clears the wind. */
export async function updateJob(
  request: APIRequestContext,
  id: number,
  changes: Partial<Pick<CreateJobInput, "windMph" | "areaAcres">>,
): Promise<Job> {
  const response = await request.patch(`/api/jobs/${id}`, { data: changes });
  if (!response.ok()) throw new Error(`update of job ${id} failed: ${response.status()} ${await response.text()}`);
  return (await response.json()) as Job;
}
