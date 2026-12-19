import { useId } from "react";

export interface FieldIds {
  id: string;
  hintId: string;
  errorId: string;
}

/** Stable ids for a control and its hint/error messages. `id` overrides the generated one. */
export function useFieldIds(id?: string): FieldIds {
  const generated = useId();
  const base = id ?? generated;
  return { id: base, hintId: `${base}-hint`, errorId: `${base}-error` };
}

/** `aria-describedby` value: the hint and the error message, when present. */
export function describedBy(ids: FieldIds, { hint, error }: { hint?: string | undefined; error?: string | undefined }) {
  return [hint ? ids.hintId : undefined, error ? ids.errorId : undefined].filter(Boolean).join(" ") || undefined;
}
