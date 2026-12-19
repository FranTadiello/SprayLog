import type { JobDto } from "@/api";

export type SortDirection = "date-asc" | "date-desc";

export const DEFAULT_SORT: SortDirection = "date-asc";

export function isSortDirection(value: unknown): value is SortDirection {
  return value === "date-asc" || value === "date-desc";
}

/** Sorts by scheduled date; ties are broken by id in the same direction. Returns a new array. */
export function sortJobs(jobs: readonly JobDto[], direction: SortDirection): JobDto[] {
  const sign = direction === "date-desc" ? -1 : 1;
  return [...jobs].sort((a, b) => {
    // ISO dates (YYYY-MM-DD) compare correctly as strings.
    if (a.scheduledDate !== b.scheduledDate) return a.scheduledDate < b.scheduledDate ? -sign : sign;
    return (a.id - b.id) * sign;
  });
}
