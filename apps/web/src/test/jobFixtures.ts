import { canAdvanceWithWind, HIGH_WIND_ALERT } from "@spraylog/shared";
import type { JobDto } from "@/api";

let nextId = 1;

/** A valid JobDto with sensible defaults; override any field. Ids auto-increment unless given. */
export function makeJob(overrides: Partial<JobDto> = {}): JobDto {
  const id = overrides.id ?? nextId++;
  return {
    id,
    fieldName: `Field ${id}`,
    crop: "Corn",
    productName: "Glyphosate",
    pilotName: "Pat Pilot",
    droneModel: { code: "T40", name: "DJI Agras T40", tankGal: 10 },
    applicationRate: 2,
    areaAcres: 10,
    scheduledDate: "2026-12-16",
    windMph: null,
    status: "PLANNED",
    totalGal: 20,
    tankLoads: 2,
    highWind: false,
    canAdvance: canAdvanceWithWind(overrides.windMph),
    // The API sends `alert` exactly when `highWind` is true.
    alert: overrides.highWind ? HIGH_WIND_ALERT : null,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * Four jobs covering every status, a high-wind job and out-of-order dates.
 * Ascending by date: 11 (Dec 10), 12 (Dec 12), 10 (Dec 16, id tie-break below 13), 13 (Dec 16).
 */
export function sampleJobs(): JobDto[] {
  return [
    makeJob({
      id: 13,
      fieldName: "North 40",
      productName: "Fungicide",
      status: "IN_PROGRESS",
      scheduledDate: "2026-12-16",
      windMph: 12,
      highWind: true,
    }),
    makeJob({
      id: 10,
      fieldName: "Várzea Grande",
      productName: "Glyphosate",
      status: "PLANNED",
      scheduledDate: "2026-12-16",
    }),
    makeJob({
      id: 11,
      fieldName: "East Pasture",
      productName: "2,4-D",
      status: "COMPLETED",
      scheduledDate: "2026-12-10",
    }),
    makeJob({
      id: 12,
      fieldName: "North Ridge",
      productName: "Herbicide",
      status: "COMPLETED",
      scheduledDate: "2026-12-12",
    }),
  ];
}
