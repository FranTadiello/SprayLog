import { COMPLETE_BLOCK_WIND_MPH, HIGH_WIND_THRESHOLD_MPH } from "./constants";

/** True when wind >= 10 mph. Missing wind is not high wind. */
export function isHighWind(windMph?: number | null): boolean {
  return typeof windMph === "number" && windMph >= HIGH_WIND_THRESHOLD_MPH;
}

/** A job can be completed only with a recorded wind below 15 mph. */
export function canCompleteWithWind(windMph?: number | null): boolean {
  return typeof windMph === "number" && Number.isFinite(windMph) && windMph < COMPLETE_BLOCK_WIND_MPH;
}
