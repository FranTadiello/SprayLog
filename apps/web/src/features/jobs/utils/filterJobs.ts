import type { JobStatus } from "@spraylog/shared";
import type { JobDto } from "@/api";

export interface JobFilters {
  /** Undefined = all statuses. */
  status?: JobStatus | undefined;
  /** Free text matched against field and product name. */
  q?: string | undefined;
}

/** Lower-cases and strips accents, so "Água" matches "agua". */
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

/**
 * Filters by status and by search text. Every word of the text must appear in the
 * field name or in the product name (case- and accent-insensitive).
 */
export function filterJobs(jobs: readonly JobDto[], { status, q }: JobFilters): JobDto[] {
  const words = normalizeText(q ?? "")
    .split(/\s+/)
    .filter(Boolean);

  return jobs.filter((job) => {
    if (status && job.status !== status) return false;
    if (words.length === 0) return true;
    const haystack = normalizeText(`${job.fieldName} ${job.productName}`);
    return words.every((word) => haystack.includes(word));
  });
}
