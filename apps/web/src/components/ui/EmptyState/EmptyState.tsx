import type { ReactNode } from "react";
import { Icon } from "../Icon";
import styles from "./EmptyState.module.css";

export type EmptyStateKind = "no-jobs" | "no-matches" | "error" | "not-found";

const COPY: Record<EmptyStateKind, { title: string; description: string }> = {
  "no-jobs": { title: "No jobs yet", description: "Create your first job to get started." },
  "no-matches": { title: "No jobs match your filters", description: "Try a different status or search term." },
  error: { title: "Couldn’t load jobs", description: "Check your connection and try again." },
  "not-found": { title: "Job not found", description: "This job may have been deleted or the link is wrong." },
};

export interface EmptyStateProps {
  kind: EmptyStateKind;
  /** Overrides the default copy for the kind. */
  title?: string;
  description?: string;
  /** Optional action, usually a full-width <Button>. */
  action?: ReactNode;
}

/** Figma "Empty State": dashed box with title, description and an optional action. */
export function EmptyState({ kind, title, description, action }: EmptyStateProps) {
  const copy = COPY[kind];
  return (
    <div className={styles.box} role={kind === "error" ? "alert" : undefined}>
      {kind === "error" ? <Icon name="error" size={32} className={styles.errorIcon} /> : null}
      <h2 className={styles.title}>{title ?? copy.title}</h2>
      <p className={styles.description}>{description ?? copy.description}</p>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
