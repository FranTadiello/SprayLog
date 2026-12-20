import { useRef, useState } from "react";
import type { JobStatus } from "@spraylog/shared";
import type { JobDto } from "@/api";
import { ConfirmModal, Icon, StatusBadge, TextField, useToast } from "@/components/ui";
import { useAdvanceJob } from "../hooks";
import { checkAdvanceWind, describeAdvance, type AdvanceKind } from "../utils";
import styles from "./AdvanceJobModal.module.css";

interface Copy {
  title: string;
  body: string;
  confirmLabel: string;
  from: JobStatus;
  to: JobStatus;
  toast: string;
  /** Asks for the wind first: the job has none saved. */
  needsWind: boolean;
}

const COPY: Record<AdvanceKind, Copy> = {
  start: {
    title: "Start job?",
    body: "The job status will change from Planned to In Progress.",
    confirmLabel: "Start job",
    from: "PLANNED",
    to: "IN_PROGRESS",
    toast: "Job started",
    needsWind: false,
  },
  "start-with-wind": {
    title: "Start job?",
    body: "Add the wind speed to start this job.",
    confirmLabel: "Start job",
    from: "PLANNED",
    to: "IN_PROGRESS",
    toast: "Job started",
    needsWind: true,
  },
  complete: {
    title: "Mark as Completed?",
    body: "The job status will change from In Progress to Completed.",
    confirmLabel: "Mark as Completed",
    from: "IN_PROGRESS",
    to: "COMPLETED",
    toast: "Job completed",
    needsWind: false,
  },
  "complete-with-wind": {
    title: "Mark as Completed?",
    body: "Add the wind speed to complete this job.",
    confirmLabel: "Mark as Completed",
    from: "IN_PROGRESS",
    to: "COMPLETED",
    toast: "Job completed",
    needsWind: true,
  },
};

interface AdvanceJobModalProps {
  job: JobDto;
  onClose: () => void;
}

/**
 * The confirmation behind "Start job" / "Mark as Completed". What it asks is decided once, when it opens
 * (the job in the cache changes under it when the advance succeeds, and the copy must not flip meanwhile).
 * Advancing a job with no wind saved asks for the wind first; it is sent as `{ windMph }`.
 */
export function AdvanceJobModal({ job, onClose }: AdvanceJobModalProps) {
  const [kind] = useState<AdvanceKind>(() => describeAdvance(job)?.kind ?? "complete");
  const copy = COPY[kind];
  const { needsWind } = copy;
  const { showToast } = useToast();
  const { advance, isPending, error } = useAdvanceJob(job.id);
  const [windText, setWindText] = useState("");
  const [attempted, setAttempted] = useState(false);
  const windInput = useRef<HTMLInputElement>(null);

  const wind = checkAdvanceWind(windText);
  const blocked = needsWind && !wind.ok && wind.reason === "blocked";
  // Too-high wind is flagged while typing; the other problems wait until the user presses Confirm.
  const windError = needsWind && !wind.ok && (blocked || attempted) ? wind.message : undefined;

  const confirm = () => {
    if (needsWind && !wind.ok) {
      setAttempted(true);
      windInput.current?.focus();
      return;
    }
    advance(needsWind && wind.ok ? { windMph: wind.windMph } : {}, () => {
      showToast(copy.toast);
      onClose();
    });
  };

  return (
    <ConfirmModal
      title={copy.title}
      confirmLabel={copy.confirmLabel}
      pending={isPending}
      confirmDisabled={blocked}
      error={error}
      onConfirm={confirm}
      onCancel={onClose}
    >
      <p>{copy.body}</p>
      <div className={styles.change} aria-hidden="true">
        <StatusBadge status={copy.from} />
        <Icon name="chevron" className={styles.arrow} />
        <StatusBadge status={copy.to} />
      </div>
      {needsWind ? (
        <TextField
          ref={windInput}
          data-autofocus=""
          label="Wind speed (mph)"
          required
          inputMode="decimal"
          placeholder="e.g. 8"
          value={windText}
          onChange={(event) => setWindText(event.target.value)}
          error={windError}
          disabled={isPending}
        />
      ) : null}
    </ConfirmModal>
  );
}
