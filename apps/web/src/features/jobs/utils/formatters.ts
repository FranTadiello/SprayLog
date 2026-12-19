const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

/** '2026-12-16' -> 'Dec 16, 2026'. Built from the string parts, so the local timezone never shifts the day. */
export function formatScheduledDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  const month = match ? MONTHS[Number(match[2]) - 1] : undefined;
  if (!match || !month) return isoDate;
  return `${month} ${Number(match[3])}, ${match[1]}`;
}

export function pluralizeJobs(count: number): string {
  return `${count} ${count === 1 ? "job" : "jobs"}`;
}
