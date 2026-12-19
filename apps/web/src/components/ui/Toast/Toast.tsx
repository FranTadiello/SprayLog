import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import styles from "./Toast.module.css";

export const TOAST_DURATION_MS = 4000;

export interface ToastProps {
  message: string;
  /** Called when the toast is closed or its timer runs out. */
  onDismiss: () => void;
  /** Figma "Show close". */
  showClose?: boolean;
  durationMs?: number;
}

/**
 * Figma "Toast": short success notice, `role="status"`, no action. Dismisses itself after ~4s; the timer
 * pauses while the pointer is over it or focus is inside it and restarts afterwards.
 */
export function Toast({ message, onDismiss, showClose = true, durationMs = TOAST_DURATION_MS }: ToastProps) {
  const [paused, setPaused] = useState(false);
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  });

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => dismiss.current(), durationMs);
    return () => window.clearTimeout(timer);
  }, [paused, durationMs]);

  return (
    <div
      role="status"
      className={styles.toast}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Icon name="check" className={styles.icon} />
      <p className={styles.message}>{message}</p>
      {showClose ? (
        <button type="button" className={styles.close} onClick={onDismiss} aria-label="Dismiss notification">
          <Icon name="close" />
        </button>
      ) : null}
    </div>
  );
}
