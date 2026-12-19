import type { ReactNode, RefObject } from "react";
import { ClearFilters } from "@/components/ui";
import type { JobListView } from "../hooks/useJobListView";
import { pluralizeJobs } from "../utils";
import { JobList } from "./JobList";
import { JobListFilters } from "./JobListFilters";
import { JobListEmpty, JobListError, JobListLoading, JobListNoMatches } from "./JobListStates";
import styles from "./JobListContent.module.css";

interface JobListContentProps extends JobListView {
  searchRef: RefObject<HTMLInputElement | null>;
  /** "+ New job" when it lives in the toolbar (desktop). */
  action?: ReactNode;
  onClearFilters: () => void;
}

/** Chooses what the list screen shows: loading, error, empty, toolbar + count + list, or no matches. */
export function JobListContent({
  jobsQuery,
  filters,
  counts,
  visibleJobs,
  searchRef,
  action,
  onClearFilters,
}: JobListContentProps) {
  if (jobsQuery.isPending) return <JobListLoading />;
  if (jobsQuery.isError) return <JobListError error={jobsQuery.error} onRetry={() => void jobsQuery.refetch()} />;
  if (jobsQuery.data.length === 0) return <JobListEmpty />;

  return (
    <>
      <JobListFilters filters={filters} counts={counts} searchRef={searchRef} action={action} />
      <div className={styles.result}>
        <p className={styles.count} aria-live="polite" aria-atomic="true">
          {pluralizeJobs(visibleJobs.length)}
        </p>
        {filters.hasActiveFilters ? <ClearFilters onClick={onClearFilters} /> : null}
      </div>
      {visibleJobs.length > 0 ? <JobList jobs={visibleJobs} /> : <JobListNoMatches onClear={onClearFilters} />}
    </>
  );
}
