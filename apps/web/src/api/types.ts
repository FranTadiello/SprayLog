import type { JobStatus } from "@spraylog/shared";

// Response shapes mirrored from the API:
//  - JobDto:        apps/api/src/modules/jobs/jobs.types.ts (built by jobs.mapper.ts)
//  - DroneModelDto: apps/api/src/modules/drone-models/drone-models.types.ts
//  - CropDto:       apps/api/src/modules/crops/crops.types.ts
// Keep in sync by hand; the web never imports from apps/api.

export interface JobDto {
  id: number;
  fieldName: string;
  crop: string;
  productName: string;
  pilotName: string;
  droneModel: { code: string; name: string; tankGal: number };
  applicationRate: number;
  areaAcres: number;
  /** ISO date, YYYY-MM-DD. */
  scheduledDate: string;
  windMph: number | null;
  status: JobStatus;
  totalGal: number;
  tankLoads: number;
  highWind: boolean;
  canComplete: boolean;
  alert: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DroneModelDto {
  id: number;
  code: string;
  name: string;
  tankGal: number;
}

export interface CropDto {
  id: number;
  name: string;
}

export interface HealthDto {
  status: string;
  database: string;
}

export interface ApiErrorDetail {
  field: string;
  message: string;
}
