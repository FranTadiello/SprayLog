import { COMPLETE_BLOCK_WIND_MPH, HIGH_WIND_THRESHOLD_MPH } from "@spraylog/shared";
import { Icon } from "@/components/ui";
import styles from "./WindAlert.module.css";
import { cx } from "@/lib/cx";

interface AlertBoxProps {
  tone: "warning" | "error";
  title: string;
  detail?: string | undefined;
  /** Id of the detail line, for `aria-describedby` on the control the alert explains. */
  detailId?: string;
}

/** Figma "Alert": icon + title + detail inside a thick border, readable without color. */
function AlertBox({ tone, title, detail, detailId }: AlertBoxProps) {
  return (
    <div className={cx(styles.alert, styles[tone])} role="status">
      <Icon name={tone === "error" ? "error" : "warning"} size={36} className={styles.icon} />
      <div className={styles.text}>
        <p className={styles.title}>{title}</p>
        {detail ? (
          <p id={detailId} className={styles.detail}>
            {detail}
          </p>
        ) : null}
      </div>
    </div>
  );
}

interface WindAlertProps {
  /** The API's alert text (`job.alert`); nothing is rendered without it. */
  alert: string | null;
  windMph: number | null;
}

/** Drift risk (wind >= 10 mph). The title is the API's text, never written here. */
export function WindAlert({ alert, windMph }: WindAlertProps) {
  if (!alert) return null;
  return (
    <AlertBox
      tone="warning"
      title={alert}
      detail={windMph === null ? undefined : `Wind ${windMph} mph. Alert starts at ${HIGH_WIND_THRESHOLD_MPH} mph.`}
    />
  );
}

/** Saved wind rules completion out; `detailId` is what the disabled "Mark as Completed" button points to. */
export function CompletionBlockedAlert({ detailId }: { detailId: string }) {
  return (
    <AlertBox
      tone="error"
      title="Completion blocked"
      detail={`Wind is ${COMPLETE_BLOCK_WIND_MPH} mph or more. You cannot mark this job as Completed.`}
      detailId={detailId}
    />
  );
}

/** In-progress job with no wind saved: completing is possible, the wind is asked for first. */
export function WindMissingAlert() {
  return <AlertBox tone="error" title="Wind speed missing" detail="Add wind speed before completing." />;
}
