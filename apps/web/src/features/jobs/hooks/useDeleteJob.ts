import { useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError, deleteJob, queryKeys } from "@/api";
import { describeDeleteError } from "../utils/delete";

export type DeleteOutcome = "deleted" | "already-deleted";

/**
 * DELETE /api/jobs/:id (soft delete on the server). A 404 means the job is already gone, which is what the
 * user wanted, so it counts as success with its own outcome. On either outcome the detail is dropped from the
 * cache (no stale copy can be reached) and cached lists go stale. `remove` ignores calls while one is in
 * flight (state would still read "idle" between two quick clicks).
 */
export function useDeleteJob(id: number) {
  const queryClient = useQueryClient();
  const inFlight = useRef(false);
  const mutation = useMutation({
    mutationFn: async (): Promise<DeleteOutcome> => {
      try {
        await deleteJob(id);
        return "deleted";
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return "already-deleted";
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.jobs.detail(id) });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.jobs.all,
        predicate: (query) => query.queryKey[1] === "list",
      });
    },
  });

  const remove = (onSuccess: (outcome: DeleteOutcome) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutation.mutate(undefined, {
      onSuccess,
      onSettled: () => {
        inFlight.current = false;
      },
    });
  };

  return {
    remove,
    isPending: mutation.isPending,
    error: mutation.isError ? describeDeleteError(mutation.error) : undefined,
  };
}
