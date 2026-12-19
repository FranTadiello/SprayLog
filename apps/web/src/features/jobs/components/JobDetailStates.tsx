import { ApiError } from "@/api";
import { Button, EmptyState, PageTitle } from "@/components/ui";
import a11y from "@/styles/a11y.module.css";
import styles from "./JobDetail.module.css";

/** Skeleton shaped like the detail (steps, totals, rows); "Loading job…" is announced once. */
export function JobDetailLoading() {
  return (
    <div aria-busy="true" className={styles.skeleton}>
      <p role="status" className={a11y.visuallyHidden}>
        Loading job…
      </p>
      <div aria-hidden="true" className={styles.skeletonBody}>
        <span className={`${styles.bar} ${styles.barTitle}`} />
        <span className={`${styles.bar} ${styles.barSteps}`} />
        <span className={`${styles.bar} ${styles.barTotals}`} />
        <span className={`${styles.bar} ${styles.barRows}`} />
      </div>
    </div>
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
  const detail =
    error instanceof ApiError && !error.isNetworkError && error.code !== "UNKNOWN_ERROR" ? error.message : undefined;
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
