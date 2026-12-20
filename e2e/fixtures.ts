import { test as base, expect } from "@playwright/test";
import type { CreateJobInput } from "@spraylog/shared";
import { advanceJob, createJob, deleteJob, jobInput, updateJob, type Job } from "./jobs";

interface Api {
  /** Creates a job through the API; it is deleted again when the test ends. */
  create(name: string, overrides?: Partial<CreateJobInput>): Promise<Job>;
  /** Advances a job one step (PLANNED -> IN_PROGRESS -> COMPLETED) with the given wind. */
  advance(job: Job, windMph?: number): Promise<Job>;
  /** Changes a job's wind (null clears it). */
  setWind(job: Job, windMph: number | null): Promise<Job>;
  /** For jobs made through the UI: deletes the job with this exact field name when the test ends. */
  cleanUpByName(fieldName: string): void;
}

/** `test` with an `api` fixture: tests that change data build their own job and never touch the seed. */
export const test = base.extend<{ api: Api }>({
  api: async ({ request }, use) => {
    const created: number[] = [];
    const names: string[] = [];
    await use({
      async create(name, overrides) {
        const job = await createJob(request, jobInput(name, overrides));
        created.push(job.id);
        return job;
      },
      advance: (job, windMph) => advanceJob(request, job.id, windMph),
      setWind: (job, windMph) => updateJob(request, job.id, { windMph }),
      cleanUpByName: (fieldName) => void names.push(fieldName),
    });
    if (names.length > 0) {
      const jobs = (await (await request.get("/api/jobs")).json()) as Job[];
      for (const job of jobs) if (names.includes(job.fieldName)) created.push(job.id);
    }
    for (const id of created) await deleteJob(request, id);
  },
});

export { expect };
