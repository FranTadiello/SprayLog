import type { JobStatus } from "@spraylog/shared";
import type { JobDto } from "@/api";

export type StatusCounts = Record<JobStatus | "ALL", number>;

export function countByStatus(jobs: readonly JobDto[]): StatusCounts {
  const counts: StatusCounts = { ALL: jobs.length, PLANNED: 0, IN_PROGRESS: 0, COMPLETED: 0 };
  for (const job of jobs) counts[job.status] += 1;
  return counts;
}
