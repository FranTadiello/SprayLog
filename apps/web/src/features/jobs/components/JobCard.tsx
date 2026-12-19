import { Link } from "react-router-dom";
import type { JobDto } from "@/api";
import { Icon, StatusBadge } from "@/components/ui";
import { useListOrigin } from "@/hooks";
import { STATUS_LABELS } from "@/lib/statusLabels";
import { formatScheduledDate } from "../utils";
import { WindBadge } from "./WindBadge";
import styles from "./JobCard.module.css";

/** One job. The whole card is a single link to the detail page. */
export function JobCard({ job }: { job: JobDto }) {
  const origin = useListOrigin();
  const date = formatScheduledDate(job.scheduledDate);
  const label = [job.fieldName, STATUS_LABELS[job.status], job.productName, `scheduled ${date}`, job.alert ?? undefined]
    .filter(Boolean)
    .join(", ");

  return (
    <Link to={`/jobs/${job.id}`} state={origin} className={styles.card} aria-label={label}>
      <span className={styles.top}>
        <span className={styles.name}>{job.fieldName}</span>
        <StatusBadge status={job.status} />
      </span>
      <span className={styles.product}>{job.productName}</span>
      <span className={styles.date}>
        <Icon name="calendar" />
        {date}
      </span>
      <WindBadge alert={job.alert} />
    </Link>
  );
}
