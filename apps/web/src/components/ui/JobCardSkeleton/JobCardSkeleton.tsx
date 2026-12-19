import { cx } from "@/lib/cx";
import styles from "./JobCardSkeleton.module.css";

/** Figma "Job Card Skeleton": decorative placeholder; the list announces loading, not the cards. */
export function JobCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.row}>
        <span className={cx(styles.bar, styles.name)} />
        <span className={cx(styles.bar, styles.badge)} />
      </div>
      <span className={cx(styles.bar, styles.product)} />
      <span className={cx(styles.bar, styles.date)} />
    </div>
  );
}
