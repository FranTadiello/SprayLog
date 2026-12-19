import type { ReactNode } from "react";
import a11y from "@/styles/a11y.module.css";
import { Icon } from "../Icon";
import type { FieldIds } from "./fieldIds";
import styles from "./FormField.module.css";
import { cx } from "@/lib/cx";

/** Props every form field shares (Figma "Form Field": label, control, optional hint, error row). */
export interface FieldChromeProps {
  label: string;
  /** Adds the visible "*" and the "required" announcement. Optional fields spell it out in the label. */
  required?: boolean;
  hint?: string;
  /** Error sentence shown under the control with an icon; also sets aria-invalid on the control. */
  error?: string | undefined;
  /** Overrides the generated id (the Error Summary links to it). */
  id?: string;
  className?: string;
}

interface FieldShellProps extends Pick<FieldChromeProps, "label" | "required" | "hint" | "error" | "className"> {
  ids: FieldIds;
  disabled?: boolean | undefined;
  children: ReactNode;
}

export function FieldShell({ ids, label, required, hint, error, disabled, className, children }: FieldShellProps) {
  const classes = cx(styles.field, className);
  return (
    <div className={classes}>
      <label htmlFor={ids.id} className={cx(styles.label, disabled && styles.labelDisabled)}>
        {label}
        {required ? (
          <>
            <span aria-hidden="true"> *</span>
            <span className={a11y.visuallyHidden}> (required)</span>
          </>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={ids.hintId} className={styles.hint}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={ids.errorId} className={styles.error}>
          <Icon name="error" className={styles.errorIcon} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}

interface FieldControlProps {
  invalid?: boolean | undefined;
  readOnly?: boolean | undefined;
  disabled?: boolean | undefined;
  children: ReactNode;
}

/** The 56px bordered box around the input and its trailing icon. */
export function FieldControl({ invalid, readOnly, disabled, children }: FieldControlProps) {
  const classes = cx(
    styles.control,
    invalid && styles.invalid,
    readOnly && styles.readOnly,
    disabled && styles.disabled,
  );
  return <div className={classes}>{children}</div>;
}
