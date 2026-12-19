import type { JobDto } from "@/api";
import { JobCard } from "./JobCard";
import styles from "./JobList.module.css";

export function JobList({ jobs }: { jobs: readonly JobDto[] }) {
  return (
    <ul className={styles.list} aria-label="Jobs">
      {jobs.map((job) => (
        <li key={job.id}>
          <JobCard job={job} />
        </li>
      ))}
    </ul>
  );
}
