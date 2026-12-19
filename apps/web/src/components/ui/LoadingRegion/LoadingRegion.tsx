import type { ReactNode } from "react";
import a11y from "@/styles/a11y.module.css";

export interface LoadingRegionProps {
  /** Announced once to assistive technology, e.g. "Loading jobs…". */
  label: string;
  /** The placeholder shapes. They are hidden from assistive technology: only `label` is announced. */
  children: ReactNode;
  /** Classes for the outer, busy region (e.g. the pulse animation). */
  className?: string;
  /** Classes for the wrapper around `children` (e.g. its grid). */
  bodyClassName?: string;
}

/** A busy region for skeletons: one visually hidden status message, and a decorative body. */
export function LoadingRegion({ label, children, className, bodyClassName }: LoadingRegionProps) {
  return (
    <div aria-busy="true" className={className}>
      <p role="status" className={a11y.visuallyHidden}>
        {label}
      </p>
      <div aria-hidden="true" className={bodyClassName}>
        {children}
      </div>
    </div>
  );
}
