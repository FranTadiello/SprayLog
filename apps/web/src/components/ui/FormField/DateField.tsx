import type { ComponentPropsWithRef } from "react";
import { cx } from "@/lib/cx";
import { Icon } from "../Icon";
import { describedBy, useFieldIds } from "./fieldIds";
import { FieldControl, FieldShell, type FieldChromeProps } from "./FieldShell";
import styles from "./FormField.module.css";

export type DateFieldProps = FieldChromeProps &
  Omit<ComponentPropsWithRef<"input">, "id" | "className" | "type" | "aria-invalid" | "aria-describedby">;

/** Figma "Form Field" / Date: native date input (native picker) with the calendar icon. */
export function DateField({ label, required, hint, error, id, className, ...input }: DateFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} required={required} hint={hint} error={error} className={className}>
      <FieldControl invalid={Boolean(error)} disabled={input.disabled}>
        <input
          {...input}
          type="date"
          id={ids.id}
          required={required}
          className={cx(styles.input, styles.date)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(ids, { hint, error })}
        />
        <Icon name="calendar" className={styles.trailing} />
      </FieldControl>
    </FieldShell>
  );
}
