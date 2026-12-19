import type { ButtonHTMLAttributes } from "react";
import { Icon, type IconName } from "../Icon";
import styles from "./IconButton.module.css";
import { cx } from "@/lib/cx";

interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> {
  icon: IconName;
  /** The accessible name: there is no visible text and no tooltip. */
  label: string;
}

/**
 * Figma "Icon Button – Delete": a 56px touch target with no fill or text and a red icon, for a destructive
 * action that sits next to a title. Hover (mouse only) tints the fill; high contrast adds a border.
 */
export function IconButton({ icon, label, className, type = "button", ...rest }: IconButtonProps) {
  return (
    <button type={type} aria-label={label} className={cx(styles.button, className)} {...rest}>
      <Icon name={icon} />
    </button>
  );
}
