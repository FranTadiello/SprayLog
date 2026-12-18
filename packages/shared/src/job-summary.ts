import { calcTankLoads, calcTotalGal } from "./calculations";
import { canCompleteWithWind, isHighWind } from "./wind";

export interface JobSummaryInput {
  applicationRate: number;
  areaAcres: number;
  tankGal: number;
  windMph?: number | null;
}

export interface JobSummary {
  totalGal: number;
  tankLoads: number;
  highWind: boolean;
  canComplete: boolean;
}

export function buildJobSummary(input: JobSummaryInput): JobSummary {
  const totalGal = calcTotalGal(input.applicationRate, input.areaAcres);
  return {
    totalGal,
    tankLoads: calcTankLoads(totalGal, input.tankGal),
    highWind: isHighWind(input.windMph),
    canComplete: canCompleteWithWind(input.windMph),
  };
}
