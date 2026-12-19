/**
 * Route param -> job id, using the API's rule: a positive integer in plain digits (no sign, decimals,
 * exponent or leading zeros). Anything else is `null`, so pages can show "not found" without a request.
 */
export function parseJobId(param: string | undefined): number | null {
  if (param === undefined || !/^[1-9]\d*$/.test(param)) return null;
  const id = Number(param);
  return Number.isSafeInteger(id) ? id : null;
}
