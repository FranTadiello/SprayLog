/** Joins the class names that are set: `cx(styles.a, on && styles.b, undefined)` -> "a b" (no stray spaces). */
export function cx(...names: readonly (string | false | null | undefined)[]): string {
  return names.filter(Boolean).join(" ");
}
