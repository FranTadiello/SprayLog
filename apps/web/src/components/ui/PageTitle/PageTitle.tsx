import type { ReactNode } from "react";
import a11y from "@/styles/a11y.module.css";
import styles from "./PageTitle.module.css";

interface PageTitleProps {
  children: ReactNode;
  /** Keeps the heading for assistive tech and the document outline when the design shows no title. */
  visuallyHidden?: boolean;
}

export function PageTitle({ children, visuallyHidden = false }: PageTitleProps) {
  return <h1 className={visuallyHidden ? a11y.visuallyHidden : styles.title}>{children}</h1>;
}
