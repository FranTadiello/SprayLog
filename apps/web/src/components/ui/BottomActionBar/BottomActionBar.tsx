import type { ReactNode } from "react";
import styles from "./BottomActionBar.module.css";
import { cx } from "@/lib/cx";

interface BottomActionBarProps {
  children: ReactNode;
  /**
   * Figma "Split": the first child keeps a fixed narrow width (Edit) and the second fills the rest (the main
   * action), so a long label such as "Mark as Completed" is not squeezed into half the row.
   */
  split?: boolean;
}

/**
 * Figma "Bottom Action Bar" (single layout, or split). Fixed to the bottom of the viewport with a full-bleed
 * background; the buttons sit inside the shared page container. Pages must reserve
 * `var(--size-bottom-bar)` of bottom padding so the bar never covers the last item.
 */
export function BottomActionBar({ children, split = false }: BottomActionBarProps) {
  return (
    <div className={styles.bar}>
      <div className={cx(styles.inner, split && styles.split)}>{children}</div>
    </div>
  );
}
