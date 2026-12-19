import type { ReactNode } from "react";
import styles from "./BottomActionBar.module.css";

/**
 * Figma "Bottom Action Bar" (single layout). Fixed to the bottom of the viewport with a full-bleed
 * background; the buttons sit inside the shared page container. Pages must reserve
 * `var(--size-bottom-bar)` of bottom padding so the bar never covers the last item.
 */
export function BottomActionBar({ children }: { children: ReactNode }) {
  return (
    <div className={styles.bar}>
      <div className={styles.inner}>{children}</div>
    </div>
  );
}
