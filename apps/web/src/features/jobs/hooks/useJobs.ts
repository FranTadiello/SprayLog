import { useQuery } from "@tanstack/react-query";
import { listJobs, queryKeys } from "@/api";

/** All non-deleted jobs in one request; filtering, sorting and counts are derived on the client. */
export function useJobs() {
  return useQuery({
    queryKey: queryKeys.jobs.list(),
    queryFn: ({ signal }) => listJobs(undefined, { signal }),
  });
}
