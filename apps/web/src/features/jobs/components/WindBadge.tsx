import { Icon } from "@/components/ui";
import styles from "./WindBadge.module.css";

/** Warning tag for jobs with wind at or above the drift threshold: icon + text, never color alone. */
export function WindBadge({ alert }: { alert: string | null }) {
  if (!alert) return null;
  return (
    <span className={styles.badge}>
      <Icon name="warning" />
      {alert}
    </span>
  );
}
