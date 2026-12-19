import { useMemo, useRef } from "react";
import { BottomActionBar, Button, ClearFilters, PageTitle } from "@/components/ui";
import { JobList, JobListEmpty, JobListError, JobListFilters, JobListLoading, JobListNoMatches } from "@/features/jobs";
import { useJobListFilters, useJobs } from "@/features/jobs/hooks";
import { countByStatus, filterJobs, pluralizeJobs, sortJobs } from "@/features/jobs/utils";
import { useMediaQuery, usePageTitle } from "@/hooks";
import { mediaQueries } from "@/styles/breakpoints";
import styles from "./JobListPage.module.css";

export function JobListPage() {
  usePageTitle("Jobs");
  const jobsQuery = useJobs();
  const filters = useJobListFilters();
  const searchRef = useRef<HTMLInputElement>(null);
  // From 1024px "+ New job" lives in the toolbar; below it is the fixed bottom bar. Never both.
  const isDesktop = useMediaQuery(mediaQueries.desktop);

  const { status, q, sort, clearFilters } = filters;
  const jobs = jobsQuery.data;
  const counts = useMemo(() => countByStatus(jobs ?? []), [jobs]);
  const visibleJobs = useMemo(() => sortJobs(filterJobs(jobs ?? [], { status, q }), sort), [jobs, status, q, sort]);

  const newJob = (
    <Button to="/jobs/new" className={isDesktop ? styles.newJob : undefined}>
      + New job
    </Button>
  );

  const handleClear = () => {
    clearFilters();
    searchRef.current?.focus();
  };

  let content;
  let hasToolbar = false;
  if (jobsQuery.isPending) {
    content = <JobListLoading />;
  } else if (jobsQuery.isError) {
    content = <JobListError error={jobsQuery.error} onRetry={() => void jobsQuery.refetch()} />;
  } else if (jobsQuery.data.length === 0) {
    content = <JobListEmpty />;
  } else {
    hasToolbar = true;
    content = (
      <>
        <JobListFilters
          filters={filters}
          counts={counts}
          searchRef={searchRef}
          action={isDesktop ? newJob : undefined}
        />
        <div className={styles.result}>
          <p className={styles.count} aria-live="polite" aria-atomic="true">
            {pluralizeJobs(visibleJobs.length)}
          </p>
          {filters.hasActiveFilters ? <ClearFilters onClick={handleClear} /> : null}
        </div>
        {visibleJobs.length > 0 ? <JobList jobs={visibleJobs} /> : <JobListNoMatches onClear={handleClear} />}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <PageTitle visuallyHidden>Jobs</PageTitle>
      {isDesktop && !hasToolbar ? <div className={styles.desktopActions}>{newJob}</div> : null}
      {content}
      {isDesktop ? null : <BottomActionBar>{newJob}</BottomActionBar>}
    </div>
  );
}
