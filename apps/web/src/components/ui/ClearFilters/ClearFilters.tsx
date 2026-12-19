import type { ButtonHTMLAttributes } from "react";
import { Icon } from "../Icon";
import styles from "./ClearFilters.module.css";

/** Figma "Clear Filters": link-style button with a close icon. */
export function ClearFilters({
  children = "Clear filters",
  className,
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "type">) {
  return (
    <button type="button" className={[styles.button, className].filter(Boolean).join(" ")} {...rest}>
      <Icon name="close" />
      <span className={styles.text}>{children}</span>
    </button>
  );
}
