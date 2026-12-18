import type { PrismaClient } from "../../src/generated/prisma/client.js";

/** Truncates every table (and restarts ids). Only ever call this on the test database. */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRawUnsafe(
    "TRUNCATE TABLE spray_jobs, crops, drone_models RESTART IDENTITY CASCADE",
  );
}

export const DRONES = [
  { code: "T50", name: "Agras T50", tankGal: 10.5 },
  { code: "T40", name: "Agras T40", tankGal: 10.5 },
  { code: "T25", name: "Agras T25", tankGal: 5.3 },
] as const;

export const CROP_NAMES = ["Corn", "Soybeans", "Wheat", "Pasture", "Other"] as const;

/** Inserts the same reference data as prisma/seed.ts (no jobs). */
export async function seedReferenceData(prisma: PrismaClient): Promise<void> {
  await prisma.droneModel.createMany({ data: DRONES.map((d) => ({ ...d })) });
  await prisma.crop.createMany({ data: CROP_NAMES.map((name) => ({ name })) });
}

type JobOverrides = Partial<
  Omit<Parameters<PrismaClient["sprayJob"]["create"]>[0]["data"], "crop" | "droneModel">
> & { cropName?: string; droneCode?: string };

/**
 * Creates a valid spray job (PLANNED, 100 acres of Corn, T50) with sensible defaults.
 * Requires reference data (seedReferenceData) to exist.
 */
export async function createJob(prisma: PrismaClient, overrides: JobOverrides = {}) {
  const { cropName = "Corn", droneCode = "T50", ...rest } = overrides;
  const crop = await prisma.crop.findUniqueOrThrow({ where: { name: cropName } });
  const drone = await prisma.droneModel.findUniqueOrThrow({ where: { code: droneCode } });
  return prisma.sprayJob.create({
    data: {
      fieldName: "Test Field",
      productName: "Test Product",
      applicationRate: 2.5,
      areaAcres: 100,
      pilotName: "Test Pilot",
      scheduledDate: new Date("2026-12-22"),
      windMph: null,
      status: "PLANNED",
      cropId: crop.id,
      droneModelId: drone.id,
      ...rest,
    },
  });
}
