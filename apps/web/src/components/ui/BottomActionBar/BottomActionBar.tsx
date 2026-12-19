import { useEffect, type ReactNode } from "react";
import styles from "./BottomActionBar.module.css";

interface BottomActionBarProps {
  children: ReactNode;
  /**
   * Figma "Stacked": children are laid out in a column (main action on top, a row of secondary actions below).
   * While mounted it marks the page so `--size-bottom-bar` grows to the taller bar, and everything that clears
   * the bar (page padding, toast) follows.
   */
  stacked?: boolean;
}

/**
 * Figma "Bottom Action Bar" (single layout, or stacked). Fixed to the bottom of the viewport with a full-bleed
 * background; the buttons sit inside the shared page container. Pages must reserve
 * `var(--size-bottom-bar)` of bottom padding so the bar never covers the last item.
 */
export function BottomActionBar({ children, stacked = false }: BottomActionBarProps) {
  useEffect(() => {
    if (!stacked) return;
    const root = document.documentElement;
    root.dataset.bottomBar = "stacked";
    return () => {
      delete root.dataset.bottomBar;
    };
  }, [stacked]);

  return (
    <div className={styles.bar}>
      <div className={[styles.inner, stacked ? styles.stacked : ""].filter(Boolean).join(" ")}>{children}</div>
    </div>
  );
}
