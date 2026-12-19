import { useMemo } from "react";
import { countByStatus, filterJobs, sortJobs } from "../utils";
import { useJobListFilters } from "./useJobListFilters";
import { useJobs } from "./useJobs";

/** Everything the job list screen derives from the one jobs request plus the URL filters. */
export function useJobListView() {
  const jobsQuery = useJobs();
  const filters = useJobListFilters();
  const { status, q, sort } = filters;
  const jobs = jobsQuery.data;
  const counts = useMemo(() => countByStatus(jobs ?? []), [jobs]);
  const visibleJobs = useMemo(() => sortJobs(filterJobs(jobs ?? [], { status, q }), sort), [jobs, status, q, sort]);
  return { jobsQuery, filters, counts, visibleJobs };
}

export type JobListView = ReturnType<typeof useJobListView>;
