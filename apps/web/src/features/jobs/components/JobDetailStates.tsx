import { Button, EmptyState, LoadingRegion, PageTitle } from "@/components/ui";
import { cx } from "@/lib/cx";
import { apiErrorDetail } from "../utils";
import styles from "./JobDetail.module.css";

/** Skeleton shaped like the detail (steps, totals, rows); "Loading job…" is announced once. */
export function JobDetailLoading() {
  return (
    <LoadingRegion label="Loading job…" className={styles.skeleton} bodyClassName={styles.skeletonBody}>
      <span className={cx(styles.bar, styles.barTitle)} />
      <span className={cx(styles.bar, styles.barSteps)} />
      <span className={cx(styles.bar, styles.barTotals)} />
      <span className={cx(styles.bar, styles.barRows)} />
    </LoadingRegion>
  );
}

/** Missing, deleted or malformed id: same screen, and for a malformed id no request was made. */
export function JobDetailNotFound() {
  return (
    <>
      <PageTitle visuallyHidden>Job details</PageTitle>
      <EmptyState
        kind="not-found"
        action={
          <Button variant="secondary" to="/">
            Back to jobs
          </Button>
        }
      />
    </>
  );
}

/** Network or server failure while loading one job. */
export function JobDetailError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const detail = apiErrorDetail(error);
  return (
    <>
      <PageTitle visuallyHidden>Job details</PageTitle>
      <EmptyState
        kind="error"
        title="Couldn’t load this job"
        {...(detail ? { description: detail } : {})}
        action={<Button onClick={onRetry}>Try again</Button>}
      />
    </>
  );
}
