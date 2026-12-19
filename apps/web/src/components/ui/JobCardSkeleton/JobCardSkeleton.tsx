import styles from "./JobCardSkeleton.module.css";

/** Figma "Job Card Skeleton": decorative placeholder; the list announces loading, not the cards. */
export function JobCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden="true">
      <div className={styles.row}>
        <span className={`${styles.bar} ${styles.name}`} />
        <span className={`${styles.bar} ${styles.badge}`} />
      </div>
      <span className={`${styles.bar} ${styles.product}`} />
      <span className={`${styles.bar} ${styles.date}`} />
    </div>
  );
}
