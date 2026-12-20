import { assertCanAdvance, JOB_STATUSES, type JobStatus } from "@spraylog/shared";

export type SeedJob = {
  fieldName: string;
  crop: string;
  productName: string;
  applicationRate: number;
  areaAcres: number;
  drone: string;
  pilotName: string;
  scheduledDate: string;
  windMph: number | null;
  status: JobStatus;
};

export const JOBS: SeedJob[] = [
  {
    fieldName: "North 40",
    crop: "Corn",
    productName: "Headline AMP fungicide",
    applicationRate: 2.5,
    areaAcres: 120,
    drone: "T50",
    pilotName: "Jake Miller",
    scheduledDate: "2026-12-22",
    windMph: null,
    status: "PLANNED",
  },
  {
    fieldName: "River Bottom",
    crop: "Soybeans",
    productName: "Glyphosate",
    applicationRate: 3,
    areaAcres: 85.5,
    drone: "T40",
    pilotName: "Sara Lopez",
    scheduledDate: "2026-12-23",
    windMph: 6,
    status: "PLANNED",
  },
  {
    fieldName: "Hilltop Pasture",
    crop: "Pasture",
    productName: "2,4-D herbicide",
    applicationRate: 2,
    areaAcres: 300,
    drone: "T25",
    pilotName: "Tom Becker",
    scheduledDate: "2026-12-18",
    windMph: 8,
    status: "IN_PROGRESS",
  },
  {
    fieldName: "East Quarter",
    crop: "Wheat",
    productName: "Prosaro fungicide",
    applicationRate: 2.25,
    areaAcres: 160,
    drone: "T50",
    pilotName: "Jake Miller",
    scheduledDate: "2026-12-17",
    windMph: 11.5,
    status: "IN_PROGRESS",
  }, // high wind alert
  {
    fieldName: "Creek Side",
    crop: "Corn",
    productName: "Urea foliar fertilizer",
    applicationRate: 4,
    areaAcres: 52.25,
    drone: "T40",
    pilotName: "Sara Lopez",
    scheduledDate: "2026-12-10",
    windMph: 6.5,
    status: "COMPLETED",
  },
  {
    fieldName: "South Field",
    crop: "Other",
    productName: "Cover crop seed mix",
    applicationRate: 1.5,
    areaAcres: 240,
    drone: "T25",
    pilotName: "Tom Becker",
    scheduledDate: "2026-12-05",
    windMph: 12,
    status: "COMPLETED",
  }, // high wind alert, still < 15
];

/**
 * A job past PLANNED must satisfy every wind rule it went through, otherwise it could not exist in the
 * app: replays each step of its history with the shared rule and throws on the first one that fails.
 */
export function assertSeedJobsReachable(jobs: readonly SeedJob[]): void {
  for (const job of jobs) {
    for (const to of JOB_STATUSES.slice(1, JOB_STATUSES.indexOf(job.status) + 1)) {
      const from = JOB_STATUSES[JOB_STATUSES.indexOf(to) - 1]!;
      try {
        assertCanAdvance({ status: from }, to, job.windMph);
      } catch (error) {
        throw new Error(`Seed job "${job.fieldName}" (${job.status}) is not reachable: ${(error as Error).message}`, {
          cause: error,
        });
      }
    }
  }
}
