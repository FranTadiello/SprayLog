import { Button, EmptyState, JobCardSkeleton, LoadingRegion } from "@/components/ui";
import { apiErrorDetail } from "../utils";
import listStyles from "./JobList.module.css";

const SKELETON_COUNT = 4;

/** Four skeleton cards; "Loading jobs…" is announced once through a status region. */
export function JobListLoading() {
  return (
    <LoadingRegion label="Loading jobs…" bodyClassName={listStyles.list}>
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <JobCardSkeleton key={index} />
      ))}
    </LoadingRegion>
  );
}

/**
 * Network or server failure. The default copy covers connectivity; a message the API itself sent
 * (it has an error code) is shown instead. Generic fallbacks like "Request failed (502)" are not.
 */
export function JobListError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const detail = apiErrorDetail(error);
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
