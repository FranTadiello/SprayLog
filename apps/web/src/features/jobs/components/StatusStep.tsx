import type { JobStatus } from "@spraylog/shared";
import { Icon } from "@/components/ui";
import a11y from "@/styles/a11y.module.css";
import { STATUS_LABELS } from "@/lib/statusLabels";
import styles from "./StatusStep.module.css";
import { cx } from "@/lib/cx";

const ORDER: readonly JobStatus[] = ["PLANNED", "IN_PROGRESS", "COMPLETED"];

export type StepState = "done" | "current" | "next";
type StepPosition = "first" | "middle" | "last";

const STATE_HINT: Record<StepState, string> = { done: "done", current: "current step", next: "not reached yet" };

function Marker({ state }: { state: StepState }) {
  if (state === "done") return <Icon name="check" size={20} className={styles.check} />;
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true" focusable="false">
      {state === "current" ? (
        <circle cx="6" cy="6" r="6" fill="currentColor" />
      ) : (
        <circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="2" />
      )}
    </svg>
  );
}

interface StatusStepProps {
  status: JobStatus;
  state: StepState;
  position: StepPosition;
}

/** Figma "Status Step": one arrow-shaped tile. Marker icon and fill carry the state, plus hidden text. */
export function StatusStep({ status, state, position }: StatusStepProps) {
  return (
    <li
      className={cx(styles.step, styles[state], styles[position])}
      aria-current={state === "current" ? "step" : undefined}
    >
      <span className={styles.marker}>
        <Marker state={state} />
      </span>
      <span className={styles.label}>{STATUS_LABELS[status]}</span>
      <span className={a11y.visuallyHidden}>, {STATE_HINT[state]}</span>
    </li>
  );
}

/** The PLANNED -> IN_PROGRESS -> COMPLETED stepper for a job's current status. */
export function StatusSteps({ status }: { status: JobStatus }) {
  const currentIndex = ORDER.indexOf(status);
  return (
    <ol className={styles.steps} aria-label="Job progress">
      {ORDER.map((step, index) => {
        // COMPLETED is the end of the flow: every step, itself included, counts as done.
        const state: StepState =
          status === "COMPLETED" || index < currentIndex ? "done" : index === currentIndex ? "current" : "next";
        const position: StepPosition = index === 0 ? "first" : index === ORDER.length - 1 ? "last" : "middle";
        return <StatusStep key={step} status={step} state={state} position={position} />;
      })}
    </ol>
  );
}
