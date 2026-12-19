import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { CreateJobInput } from "@spraylog/shared";
import { createJob, queryKeys } from "@/api";

/** POST /api/jobs; on success every cached jobs query (list, details) is refetched when next used. */
export function useCreateJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateJobInput) => createJob(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.jobs.all }),
  });
}
