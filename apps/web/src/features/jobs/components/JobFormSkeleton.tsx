import { LoadingRegion } from "@/components/ui";
import form from "./JobForm.module.css";
import styles from "./JobFormSkeleton.module.css";

const FIELD_COUNT = 10;

/** Form-shaped placeholder while the job to edit loads; "Loading job…" is announced once. */
export function JobFormSkeleton() {
  return (
    <LoadingRegion label="Loading job…" className={styles.skeleton} bodyClassName={form.grid}>
      {Array.from({ length: FIELD_COUNT }, (_, index) => (
        <span key={index} className={styles.field} />
      ))}
    </LoadingRegion>
  );
}
