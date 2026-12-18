import type { HTMLAttributes } from "react";
import styles from "./ResponsiveGrid.module.css";

/** 1 column on mobile, 2 from 640px, 3 from 1024px. */
export function ResponsiveGrid({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={className ? `${styles.grid} ${className}` : styles.grid} {...rest} />;
}
