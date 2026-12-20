// Code written by a teammate, kept exactly as received so the bug tests can prove each defect.
// Do not fix it here. The correct rules live in `packages/shared` (see BUG_REPORT.md).

type Drone = "T50" | "T40" | "T25";
const TANK_GAL: Record<Drone, number> = { T50: 10.5, T40: 10.5, T25: 5.3 };

export function planJob(rateGalPerAcre: number, acres: number, drone: Drone, windMph?: number) {
  const totalGal = Math.round(rateGalPerAcre * acres, );
  const tankLoads = Math.round(totalGal / TANK_GAL[drone]);
  const highWind = windMph !== undefined && windMph > 10;
  const canComplete = windMph === undefined || windMph <= 15;
  return { totalGal, tankLoads, highWind, canComplete };
}

