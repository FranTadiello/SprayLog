import styles from "./StatBox.module.css";

interface StatBoxProps {
  label: string;
  /** The result, already formatted ("300.00", "29"). */
  value: string;
  unit: string;
}

/** Figma "Stat Box": a calculated result with a 40px number, readable at arm's length. */
export function StatBox({ label, value, unit }: StatBoxProps) {
  return (
    <div className={styles.box}>
      <p className={styles.label}>{label}</p>
      <p className={styles.value}>{value}</p>
      <p className={styles.unit}>{unit}</p>
    </div>
  );
}
