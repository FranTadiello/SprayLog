import type { ComponentPropsWithRef } from "react";
import { cx } from "@/lib/cx";
import { Icon } from "../Icon";
import { describedBy, useFieldIds } from "./fieldIds";
import { FieldControl, FieldShell, type FieldChromeProps } from "./FieldShell";
import styles from "./FormField.module.css";

export interface SelectOption {
  value: string;
  label: string;
}

export type SelectFieldProps = FieldChromeProps &
  Omit<ComponentPropsWithRef<"select">, "id" | "className" | "children" | "aria-invalid" | "aria-describedby"> & {
    options: readonly SelectOption[];
    /** Text of the empty first option, e.g. "Select crop". */
    placeholder: string;
    /** Options are still loading: the select is disabled and shows "Loading…". */
    loading?: boolean;
  };

/** Figma "Form Field" / Select: a native <select> with a chevron icon. */
export function SelectField({
  label,
  required,
  hint,
  error,
  id,
  className,
  options,
  placeholder,
  loading = false,
  disabled,
  ...select
}: SelectFieldProps) {
  const ids = useFieldIds(id);
  const isDisabled = disabled || loading;
  return (
    <FieldShell
      ids={ids}
      label={label}
      required={required}
      hint={hint}
      error={error}
      disabled={isDisabled}
      className={className}
    >
      <FieldControl invalid={Boolean(error)} disabled={isDisabled}>
        <select
          {...select}
          id={ids.id}
          required={required}
          disabled={isDisabled}
          className={cx(styles.input, styles.select)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(ids, { hint, error })}
          aria-busy={loading || undefined}
        >
          <option value="">{loading ? "Loading…" : placeholder}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Icon name="chevron" className={styles.trailing} />
      </FieldControl>
    </FieldShell>
  );
}
