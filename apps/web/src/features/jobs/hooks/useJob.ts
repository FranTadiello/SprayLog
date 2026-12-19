import { useQuery } from "@tanstack/react-query";
import { ApiError, getJob, queryKeys } from "@/api";

/** One job by id. A 4xx (e.g. 404) is final, so it is not retried; network and 5xx errors get one retry. */
export function useJob(id: number) {
  return useQuery({
    queryKey: queryKeys.jobs.detail(id),
    queryFn: ({ signal }) => getJob(id, { signal }),
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status >= 400 && error.status < 500) && failureCount < 1,
  });
}
