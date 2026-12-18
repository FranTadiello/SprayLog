import { HIGH_WIND_ALERT, buildJobSummary } from "@spraylog/shared";
import type { JobDto, JobWithRelations } from "./jobs.types.js";

export function toJobDto(row: JobWithRelations): JobDto {
  const { droneModel } = row;
  const summary = buildJobSummary({
    applicationRate: row.applicationRate,
    areaAcres: row.areaAcres,
    tankGal: droneModel.tankGal,
    windMph: row.windMph,
  });

  return {
    id: row.id,
    fieldName: row.fieldName,
    crop: row.crop.name,
    productName: row.productName,
    pilotName: row.pilotName,
    droneModel: { code: droneModel.code, name: droneModel.name, tankGal: droneModel.tankGal },
    applicationRate: row.applicationRate,
    areaAcres: row.areaAcres,
    scheduledDate: row.scheduledDate.toISOString().slice(0, 10),
    windMph: row.windMph,
    status: row.status,
    ...summary,
    alert: summary.highWind ? HIGH_WIND_ALERT : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
