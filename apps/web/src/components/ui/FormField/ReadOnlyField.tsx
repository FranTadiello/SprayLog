import { Icon } from "../Icon";
import { describedBy, useFieldIds } from "./fieldIds";
import { FieldControl, FieldShell, type FieldChromeProps } from "./FieldShell";
import styles from "./FormField.module.css";

export interface ReadOnlyFieldProps extends Omit<FieldChromeProps, "required" | "error"> {
  value: string;
  name?: string;
}

/**
 * Figma "Form Field" / Read-only: dashed box with a lock. It is `readOnly`, not `disabled`, so it stays
 * focusable and its value is read out; it is never submitted by the form state (no `name` by default).
 */
export function ReadOnlyField({ label, hint, id, className, value, name }: ReadOnlyFieldProps) {
  const ids = useFieldIds(id);
  return (
    <FieldShell ids={ids} label={label} hint={hint} className={className}>
      <FieldControl readOnly>
        <input
          type="text"
          id={ids.id}
          {...(name ? { name } : {})}
          value={value}
          readOnly
          autoComplete="off"
          className={styles.input}
          aria-describedby={describedBy(ids, { hint })}
        />
        <Icon name="lock" className={styles.trailing} />
      </FieldControl>
    </FieldShell>
  );
}
