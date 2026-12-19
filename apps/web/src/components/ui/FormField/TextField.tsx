import type { ComponentPropsWithRef } from "react";
import { describedBy, useFieldIds } from "./fieldIds";
import { FieldControl, FieldShell, type FieldChromeProps } from "./FieldShell";
import styles from "./FormField.module.css";

export type TextFieldProps = FieldChromeProps &
  Omit<ComponentPropsWithRef<"input">, "id" | "className" | "aria-invalid" | "aria-describedby">;

/** Figma "Form Field" / Text. Works with React Hook Form's `register` (ref + name + handlers). */
export function TextField({ label, required, hint, error, id, className, ...input }: TextFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} required={required} hint={hint} error={error} className={className}>
      <FieldControl invalid={Boolean(error)} disabled={input.disabled}>
        <input
          type="text"
          autoComplete="off"
          {...input}
          id={ids.id}
          required={required}
          className={styles.input}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(ids, { hint, error })}
        />
      </FieldControl>
    </FieldShell>
  );
}
