import type { ReactNode } from "react";
import styles from "./DetailRow.module.css";

interface DetailRowProps {
  label: string;
  children: ReactNode;
}

/** Figma "Detail Row": one key/value line. Render inside a <dl> (see DetailList). */
export function DetailRow({ label, children }: DetailRowProps) {
  return (
    <div className={styles.row}>
      <dt className={styles.label}>{label}</dt>
      <dd className={styles.value}>{children}</dd>
    </div>
  );
}

/** The <dl> that groups DetailRows. */
export function DetailList({ children }: { children: ReactNode }) {
  return <dl className={styles.list}>{children}</dl>;
}
