import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { AdvanceJobInput } from "@spraylog/shared";
import { advanceJob, ApiError, queryKeys, type JobDto } from "@/api";
import { describeAdvanceError } from "../utils/advance";

/**
 * POST /api/jobs/:id/advance. The body is always JSON (`{}` or `{ windMph }`), never a status: the server
 * decides the next step. On success the returned job replaces the cached detail and cached lists go stale.
 * A 404/409 means the job is gone or someone else moved it, so the detail is refetched to show the truth.
 * `advance` ignores calls while one is in flight (state would still read "idle" between two quick clicks).
 */
export function useAdvanceJob(id: number) {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: (input: AdvanceJobInput) => advanceJob(id, input),
    onSuccess: (job) => {
      queryClient.setQueryData(queryKeys.jobs.detail(id), job);
      void queryClient.invalidateQueries({
        queryKey: queryKeys.jobs.all,
        predicate: (query) => query.queryKey[1] === "list",
      });
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        void queryClient.invalidateQueries({ queryKey: queryKeys.jobs.detail(id) });
      }
    },
  });

  const advance = (input: AdvanceJobInput, onSuccess: (job: JobDto) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(input, {
      onSuccess,
      onSettled: () => {
        inFlight.current = false;
      },
    });
  };

  return {
    advance,
    isPending: mutation.isPending,
    error: mutation.isError ? describeAdvanceError(mutation.error) : undefined,
  };
}
