import type { JobStatus } from "@spraylog/shared";
import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { isJobStatus } from "@/lib/statusLabels";
import { DEFAULT_SORT, isSortDirection, type SortDirection } from "../utils";

/**
 * The list filters live in the URL (`?status=IN_PROGRESS&q=north&sort=date-desc`), so they survive
 * reloads and can be shared. Invalid values are ignored. Search and sort changes replace the history
 * entry (typing must not flood Back); a status change is a normal navigation. Other params are kept.
 */
export function useJobListFilters() {
  const [params, setParams] = useSearchParams();

  const statusParam = params.get("status");
  const status: JobStatus | undefined = isJobStatus(statusParam) ? statusParam : undefined;
  const q = params.get("q") ?? "";
  const sortParam = params.get("sort");
  const sort: SortDirection = isSortDirection(sortParam) ? sortParam : DEFAULT_SORT;

  const update = useCallback(
    (changes: Record<string, string | undefined>, replace: boolean) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
          }
          return next;
        },
        { replace },
      );
    },
    [setParams],
  );

  const setStatus = useCallback((value: JobStatus | undefined) => update({ status: value }, false), [update]);
  const setQ = useCallback((value: string) => update({ q: value }, true), [update]);
  const setSort = useCallback(
    (value: SortDirection) => update({ sort: value === DEFAULT_SORT ? undefined : value }, true),
    [update],
  );
  /** Resets status, search and sort to their defaults (all removed from the URL, other params kept). */
  const clearFilters = useCallback(() => update({ status: undefined, q: undefined, sort: undefined }, true), [update]);

  return {
    status,
    q,
    sort,
    setStatus,
    setQ,
    setSort,
    hasActiveFilters: status !== undefined || q.trim() !== "",
    clearFilters,
  };
}

export type JobListFilterState = ReturnType<typeof useJobListFilters>;
