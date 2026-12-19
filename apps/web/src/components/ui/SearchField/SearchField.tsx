import { useId, type InputHTMLAttributes, type Ref } from "react";
import a11y from "@/styles/a11y.module.css";
import { Icon } from "../Icon";
import styles from "./SearchField.module.css";
import { cx } from "@/lib/cx";

export interface SearchFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> {
  /** Accessible label (visually hidden; the placeholder is the visible hint, as in Figma). */
  label: string;
  ref?: Ref<HTMLInputElement>;
}

/** Figma "Search Field": 56px, visible border, search icon + placeholder. */
export function SearchField({ label, className, ref, ...rest }: SearchFieldProps) {
  const id = useId();
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={id} className={a11y.visuallyHidden}>
        {label}
      </label>
      <Icon name="search" className={styles.icon} />
      <input id={id} ref={ref} type="search" className={styles.input} autoComplete="off" {...rest} />
    </div>
  );
}
