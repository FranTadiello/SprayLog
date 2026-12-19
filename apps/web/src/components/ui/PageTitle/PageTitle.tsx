import type { ReactNode } from "react";
import a11y from "@/styles/a11y.module.css";
import styles from "./PageTitle.module.css";
import { cx } from "@/lib/cx";

interface PageTitleProps {
  children: ReactNode;
  /** Keeps the heading for assistive tech and the document outline when the design shows no title. */
  visuallyHidden?: boolean;
  /** Figma "Actions=Trailing": a control at the right of the title row; a long title wraps beside it. */
  action?: ReactNode;
  /** Class for the title row; only used together with `action`. */
  className?: string;
}

export function PageTitle({ children, visuallyHidden = false, action, className }: PageTitleProps) {
  const title = <h1 className={visuallyHidden ? a11y.visuallyHidden : styles.title}>{children}</h1>;
  if (!action) return title;
  return (
    <div className={cx(styles.row, className)}>
      {title}
      <div className={styles.action}>{action}</div>
    </div>
  );
}
