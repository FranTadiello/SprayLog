import type { JobStatus } from "@spraylog/shared";
import { STATUS_LABELS } from "@/features/jobs/utils/statusLabels";
import styles from "./StatusBadge.module.css";
import { cx } from "@/lib/cx";

const STATUS_CLASS: Record<JobStatus, string> = {
  PLANNED: "planned",
  IN_PROGRESS: "inProgress",
  COMPLETED: "completed",
};

/** 12px status mark: hollow circle (Planned), filled dot (In Progress), check (Completed). */
function StatusMark({ status }: { status: JobStatus }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false">
      {status === "PLANNED" ? <circle cx="6" cy="6" r="4" stroke="currentColor" strokeWidth="2" /> : null}
      {status === "IN_PROGRESS" ? <circle cx="6" cy="6" r="5" fill="currentColor" /> : null}
      {status === "COMPLETED" ? (
        <path d="M1.5 6.5L4.5 9.5L10.5 2.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : null}
    </svg>
  );
}

/** Figma "Status Badge": icon + word + fill (hollow / filled / solid), readable without color. */
export function StatusBadge({ status }: { status: JobStatus }) {
  return (
    <span className={cx(styles.badge, styles[STATUS_CLASS[status]])}>
      <StatusMark status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}
