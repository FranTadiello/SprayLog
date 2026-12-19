import { ApiError } from "@/api";
import { Button, EmptyState, JobCardSkeleton } from "@/components/ui";
import a11y from "@/styles/a11y.module.css";
import listStyles from "./JobList.module.css";

const SKELETON_COUNT = 4;

/** Four skeleton cards; "Loading jobs…" is announced once through a status region. */
export function JobListLoading() {
  return (
    <div aria-busy="true">
      <p role="status" className={a11y.visuallyHidden}>
        Loading jobs…
      </p>
      <div className={listStyles.list}>
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <JobCardSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

/**
 * Network or server failure. The default copy covers connectivity; a message the API itself sent
 * (it has an error code) is shown instead. Generic fallbacks like "Request failed (502)" are not.
 */
export function JobListError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const detail =
    error instanceof ApiError && !error.isNetworkError && error.code !== "UNKNOWN_ERROR" ? error.message : undefined;
  return (
    <EmptyState
      kind="error"
      {...(detail ? { description: detail } : {})}
      action={<Button onClick={onRetry}>Try again</Button>}
    />
  );
}

/** No jobs exist at all. The "+ New job" action lives in the page's action bar, not here. */
export function JobListEmpty() {
  return <EmptyState kind="no-jobs" />;
}

/** Jobs exist but the current filters match none of them. */
export function JobListNoMatches({ onClear }: { onClear: () => void }) {
  return (
    <EmptyState
      kind="no-matches"
      action={
        <Button variant="secondary" onClick={onClear}>
          Clear filters
        </Button>
      }
    />
  );
}
