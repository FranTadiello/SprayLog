import { HIGH_WIND_THRESHOLD_MPH } from "@spraylog/shared";
import { Icon } from "@/components/ui";
import styles from "./WindAlert.module.css";

interface WindAlertProps {
  /** The API's alert text (`job.alert`); nothing is rendered without it. */
  alert: string | null;
  windMph: number | null;
}

/** Figma "Alert" (drift risk): icon + title + detail inside a thick border, readable without color. */
export function WindAlert({ alert, windMph }: WindAlertProps) {
  if (!alert) return null;
  return (
    <div className={styles.alert} role="status">
      <Icon name="warning" size={36} className={styles.icon} />
      <div className={styles.text}>
        <p className={styles.title}>{alert}</p>
        {windMph === null ? null : (
          <p className={styles.detail}>
            Wind {windMph} mph. Alert starts at {HIGH_WIND_THRESHOLD_MPH} mph.
          </p>
        )}
      </div>
    </div>
  );
}
