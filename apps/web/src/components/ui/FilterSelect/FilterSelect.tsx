import { useId, type ChangeEvent } from "react";
import { Icon } from "../Icon";
import styles from "./FilterSelect.module.css";

export interface FilterSelectOption {
  value: string;
  label: string;
}

export interface FilterSelectProps {
  /** Visible small label inside the box, also the accessible name. */
  label: string;
  value: string;
  options: readonly FilterSelectOption[];
  onChange: (value: string) => void;
  /** A non-default value is chosen: blue fill and a heavier border (Figma "Active"). */
  active?: boolean;
  className?: string;
}

/** Figma "Filter Select": a native <select> with the label inside the 56px box and a chevron. */
export function FilterSelect({ label, value, options, onChange, active = false, className }: FilterSelectProps) {
  const id = useId();
  const classes = [styles.box, active ? styles.active : undefined, className].filter(Boolean).join(" ");

  return (
    <div className={classes}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <select
        id={id}
        className={styles.select}
        value={value}
        onChange={(event: ChangeEvent<HTMLSelectElement>) => onChange(event.target.value)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <Icon name="chevron" className={styles.chevron} />
    </div>
  );
}
