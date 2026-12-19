import { useNavigate } from "react-router-dom";
import type { JobDto } from "@/api";
import { ConfirmModal, useToast } from "@/components/ui";
import { useDeleteJob } from "../hooks";
import { formatScheduledDate } from "../utils";
import styles from "./DeleteJobModal.module.css";

interface DeleteJobModalProps {
  job: JobDto;
  onClose: () => void;
}

/**
 * The confirmation behind "Delete" (Figma "Confirm – delete job"). On success it leaves the detail for the
 * list with `replace`, so Back never returns to a deleted job, and says what happened in a toast.
 * A job already deleted elsewhere (404) ends the same way, with its own toast.
 */
export function DeleteJobModal({ job, onClose }: DeleteJobModalProps) {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { remove, isPending, error } = useDeleteJob(job.id);

  const confirm = () =>
    remove((outcome) => {
      navigate("/", { replace: true });
      showToast(outcome === "deleted" ? "Job deleted" : "Job already deleted");
    });

  return (
    <ConfirmModal
      tone="danger"
      title={`Delete ${job.fieldName}?`}
      confirmLabel="Delete job"
      pendingLabel="Deleting…"
      pending={isPending}
      error={error}
      onConfirm={confirm}
      onCancel={onClose}
    >
      <p>This job will be removed permanently. This cannot be undone.</p>
      <div className={styles.summary}>
        <strong className={styles.name}>{job.fieldName}</strong>
        <span className={styles.meta}>
          {job.productName} · {formatScheduledDate(job.scheduledDate)}
        </span>
      </div>
    </ConfirmModal>
  );
}
