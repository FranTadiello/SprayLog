import { useEffect, useId, useRef, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { Button } from "../Button";
import { Icon } from "../Icon";
import styles from "./ConfirmModal.module.css";

export interface ConfirmModalProps {
  title: string;
  /** The question or explanation; it is the dialog's accessible description. May hold extra controls (a field). */
  children: ReactNode;
  /** `danger` adds the warning icon and a solid red confirm button (Figma Tone=Danger). */
  tone?: "primary" | "danger";
  confirmLabel: string;
  cancelLabel?: string;
  /** Confirm text while the request runs. */
  pendingLabel?: string;
  pending?: boolean;
  /** For rules the content enforces (e.g. wind too high): Confirm is dimmed and does nothing. */
  confirmDisabled?: boolean;
  /** A failure from the last attempt; the modal stays open so the user can retry or cancel. */
  error?: string | undefined;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Figma "Confirm Modal". Mount it to open it, unmount it to close it. It is a native <dialog> opened with
 * showModal(): top layer, inert background and focus trap come from the browser (where showModal is missing,
 * e.g. jsdom, it falls back to the `open` attribute). On open, focus goes to the element marked
 * `data-autofocus` (a field inside `children`) or else Cancel, the safe choice; on close it returns to what
 * had focus before. Escape cancels unless a request is pending. Confirm is a submit button, so Enter in a
 * field confirms.
 */
export function ConfirmModal({
  title,
  children,
  tone = "primary",
  confirmLabel,
  cancelLabel = "Cancel",
  pendingLabel = "Saving…",
  pending = false,
  confirmDisabled = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const danger = tone === "danger";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
    (
      dialog.querySelector<HTMLElement>("[data-autofocus]") ?? dialog.querySelector<HTMLElement>("[data-cancel]")
    )?.focus();
    return () => {
      if (typeof dialog.close === "function") dialog.close();
      else dialog.removeAttribute("open");
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  // A disabled Confirm cannot keep focus; park it on the dialog so keyboard and screen reader stay inside.
  useEffect(() => {
    if (pending) dialogRef.current?.focus();
  }, [pending]);

  const cancel = () => {
    if (!pending) onCancel();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    cancel();
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!pending && !confirmDisabled) onConfirm();
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      tabIndex={-1}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        // Native close request (e.g. Android back): same rule as Escape.
        event.preventDefault();
        cancel();
      }}
    >
      <form className={styles.card} onSubmit={handleSubmit} noValidate>
        <div className={styles.titleRow}>
          {danger ? <Icon name="warning" size={28} className={styles.dangerIcon} /> : null}
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
        </div>
        <div id={descriptionId} className={styles.body}>
          {children}
        </div>
        {error ? (
          <p role="alert" className={styles.error}>
            <Icon name="error" className={styles.errorIcon} />
            <span>{error}</span>
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button
            type="submit"
            variant={danger ? "destructive" : "primary"}
            disabled={pending || confirmDisabled}
            aria-busy={pending || undefined}
          >
            {pending ? pendingLabel : confirmLabel}
          </Button>
          <Button variant="secondary" disabled={pending} onClick={cancel} data-cancel="">
            {cancelLabel}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
