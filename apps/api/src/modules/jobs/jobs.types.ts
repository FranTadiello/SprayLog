import type { JobStatus } from "@spraylog/shared";
import type { Prisma } from "../../generated/prisma/client.js";

/** Spray job row as returned by Prisma, with its crop and drone model joined. */
export type JobWithRelations = Prisma.SprayJobGetPayload<{
  include: { crop: true; droneModel: true };
}>;

/** Persistence input for a new job, with references already resolved to ids. */
export interface CreateJobData {
  fieldName: string;
  cropId: number;
  productName: string;
  applicationRate: number;
  areaAcres: number;
  droneModelId: number;
  pilotName: string;
  scheduledDate: Date;
  windMph: number | null;
}

/** Persistence input for a partial update: only the provided fields are written. */
export type UpdateJobData = Partial<CreateJobData>;

/** Persistence input for a status advance, with the wind that goes with it, if sent. */
export interface AdvanceJobData {
  status: JobStatus;
  windMph?: number;
}

/** Contract shared by every job endpoint. Totals are derived at read time. */
export interface JobDto {
  id: number;
  fieldName: string;
  crop: string;
  productName: string;
  pilotName: string;
  droneModel: { code: string; name: string; tankGal: number };
  applicationRate: number;
  areaAcres: number;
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
