import { JOB_STATUSES, type JobStatus } from "@spraylog/shared";
import type { ReactNode, Ref } from "react";
import { FilterSelect, SearchField, type FilterSelectOption } from "@/components/ui";
import type { JobListFilterState as Filters } from "../hooks";
import { isJobStatus, STATUS_LABELS } from "@/lib/statusLabels";
import { isSortDirection, type StatusCounts } from "../utils";
import styles from "./JobListFilters.module.css";
import { cx } from "@/lib/cx";

const ALL = "ALL";

const SORT_OPTIONS: readonly FilterSelectOption[] = [
  { value: "date-asc", label: "Date ↑" },
  { value: "date-desc", label: "Date ↓" },
];

interface JobListFiltersProps {
  filters: Pick<Filters, "status" | "q" | "sort" | "setStatus" | "setQ" | "setSort">;
  /** Counts per status over ALL jobs, independent of the other filters. */
  counts: StatusCounts;
  searchRef?: Ref<HTMLInputElement>;
  /** Extra control at the end of the row (the desktop "+ New job" button). */
  action?: ReactNode;
}

/** Search + Status + Sort. One column of rows on mobile, a single row from 640px. */
export function JobListFilters({ filters, counts, searchRef, action }: JobListFiltersProps) {
  const statusOptions: FilterSelectOption[] = [
    { value: ALL, label: `All (${counts.ALL})` },
    ...JOB_STATUSES.map((status: JobStatus) => ({
      value: status,
      label: `${STATUS_LABELS[status]} (${counts[status]})`,
    })),
  ];

  return (
    <div role="search" aria-label="Filter jobs" className={cx(styles.toolbar, action ? styles.withAction : undefined)}>
      <SearchField
        {...(searchRef ? { ref: searchRef } : {})}
        label="Search jobs"
        placeholder="Search field or product"
        value={filters.q}
        onChange={(event) => filters.setQ(event.target.value)}
        className={styles.search}
      />
      <div className={styles.selects}>
        <FilterSelect
          label="Status"
          value={filters.status ?? ALL}
          options={statusOptions}
          active={filters.status !== undefined}
          onChange={(value) => filters.setStatus(isJobStatus(value) ? value : undefined)}
          className={styles.status}
        />
        <FilterSelect
          label="Sort"
          value={filters.sort}
          options={SORT_OPTIONS}
          onChange={(value) => {
            if (isSortDirection(value)) filters.setSort(value);
          }}
          className={styles.sort}
        />
      </div>
      {action ? <div className={styles.action}>{action}</div> : null}
    </div>
  );
}
