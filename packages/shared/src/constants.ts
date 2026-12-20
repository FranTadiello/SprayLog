export const JOB_STATUSES = ["PLANNED", "IN_PROGRESS", "COMPLETED"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const CROPS = ["Corn", "Soybeans", "Wheat", "Pasture", "Other"] as const;
export type Crop = (typeof CROPS)[number];

export const DRONE_MODELS = [
  { code: "T50", name: "Agras T50", tankGal: 10.5 },
  { code: "T40", name: "Agras T40", tankGal: 10.5 },
  { code: "T25", name: "Agras T25", tankGal: 5.3 },
] as const;
export type DroneModel = (typeof DRONE_MODELS)[number];
export type DroneCode = DroneModel["code"];
export const DRONE_CODES = DRONE_MODELS.map((d) => d.code) as readonly DroneCode[];

/** Wind at or above this speed (mph) raises the drift-risk alert. */
export const HIGH_WIND_THRESHOLD_MPH = 10;
/** Wind at or above this speed (mph) blocks advancing a job (starting or completing it). */
export const ADVANCE_BLOCK_WIND_MPH = 15;

export const HIGH_WIND_ALERT = "High wind, drift risk";

export const FIELD_LIMITS = {
  fieldName: { min: 2, max: 80 },
  productName: { min: 1, max: 120 },
  pilotName: { min: 1, max: 80 },
  /** gal/acre; exclusive minimum 0 */
  applicationRate: { exclusiveMin: 0, max: 10 },
  /** acres; exclusive minimum 0 */
  areaAcres: { exclusiveMin: 0, max: 2000 },
  /** mph; inclusive minimum */
  windMph: { min: 0 },
} as const;
