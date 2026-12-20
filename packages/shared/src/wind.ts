import { ADVANCE_BLOCK_WIND_MPH, HIGH_WIND_THRESHOLD_MPH } from "./constants";

/** True when wind >= 10 mph. Missing wind is not high wind. */
export function isHighWind(windMph?: number | null): boolean {
  return typeof windMph === "number" && windMph >= HIGH_WIND_THRESHOLD_MPH;
}

/** A job can be started or completed only with a recorded wind below 15 mph. */
export function canAdvanceWithWind(windMph?: number | null): boolean {
  return typeof windMph === "number" && Number.isFinite(windMph) && windMph < ADVANCE_BLOCK_WIND_MPH;
}
