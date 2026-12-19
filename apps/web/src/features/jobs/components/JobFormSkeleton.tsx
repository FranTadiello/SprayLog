import a11y from "@/styles/a11y.module.css";
import form from "./JobForm.module.css";
import styles from "./JobFormSkeleton.module.css";

const FIELD_COUNT = 10;

/** Form-shaped placeholder while the job to edit loads; "Loading job…" is announced once. */
export function JobFormSkeleton() {
  return (
    <div aria-busy="true" className={styles.skeleton}>
      <p role="status" className={a11y.visuallyHidden}>
        Loading job…
      </p>
      <div aria-hidden="true" className={form.grid}>
        {Array.from({ length: FIELD_COUNT }, (_, index) => (
          <span key={index} className={styles.field} />
        ))}
      </div>
    </div>
  );
}
