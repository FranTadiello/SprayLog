import { useRef } from "react";
import { BottomActionBar, Button, PageTitle } from "@/components/ui";
import { JobListContent } from "@/features/jobs";
import { useJobListView } from "@/features/jobs/hooks";
import { useListOrigin, useMediaQuery, usePageTitle } from "@/hooks";
import { mediaQueries } from "@/styles/breakpoints";
import styles from "./JobListPage.module.css";

export function JobListPage() {
  usePageTitle("Jobs");
  const view = useJobListView();
  const searchRef = useRef<HTMLInputElement>(null);
  // From 1024px "+ New job" lives in the toolbar; below it is the fixed bottom bar. Never both.
  const isDesktop = useMediaQuery(mediaQueries.desktop);
  const origin = useListOrigin();
  const hasToolbar = view.jobsQuery.isSuccess && view.jobsQuery.data.length > 0;

  const newJob = (
    <Button to="/jobs/new" state={origin} className={isDesktop ? styles.newJob : undefined}>
      + New job
    </Button>
  );

  const handleClear = () => {
    view.filters.clearFilters();
    searchRef.current?.focus();
  };

  return (
    <div className={styles.page}>
      <PageTitle visuallyHidden>Jobs</PageTitle>
      {isDesktop && !hasToolbar ? <div className={styles.desktopActions}>{newJob}</div> : null}
      <JobListContent
        {...view}
        searchRef={searchRef}
        action={isDesktop ? newJob : undefined}
        onClearFilters={handleClear}
      />
      {isDesktop ? null : <BottomActionBar>{newJob}</BottomActionBar>}
    </div>
  );
}
