import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { UpdateJobInput } from "@spraylog/shared";
import { queryKeys, updateJob } from "@/api";

/**
 * PATCH /api/jobs/:id. On success the saved job replaces the cached detail (so the detail page shows it at once)
 * and every cached list is marked stale.
 */
export function useUpdateJob(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateJobInput) => updateJob(id, input),
    onSuccess: (job) => {
      queryClient.setQueryData(queryKeys.jobs.detail(id), job);
      return queryClient.invalidateQueries({
        queryKey: queryKeys.jobs.all,
        predicate: (query) => query.queryKey[1] === "list",
      });
    },
  });
}
