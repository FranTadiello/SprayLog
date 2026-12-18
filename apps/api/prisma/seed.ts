import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type JobStatus } from "../src/generated/prisma/client.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DRONES = [
  { code: "T50", name: "Agras T50", tankGal: 10.5 },
  { code: "T40", name: "Agras T40", tankGal: 10.5 },
  { code: "T25", name: "Agras T25", tankGal: 5.3 },
];

const CROPS = ["Corn", "Soybeans", "Wheat", "Pasture", "Other"];

type SeedJob = {
  fieldName: string;
  crop: string;
  productName: string;
  applicationRate: number;
  areaAcres: number;
  drone: string;
  pilotName: string;
  scheduledDate: string;
  windMph: number | null;
  status: JobStatus;
};

const JOBS: SeedJob[] = [
  {
    fieldName: "North 40",
    crop: "Corn",
    productName: "Headline AMP fungicide",
    applicationRate: 2.5,
    areaAcres: 120,
    drone: "T50",
    pilotName: "Jake Miller",
    scheduledDate: "2026-12-22",
    windMph: null,
    status: "PLANNED",
  },
  {
    fieldName: "River Bottom",
    crop: "Soybeans",
    productName: "Glyphosate",
    applicationRate: 3,
    areaAcres: 85.5,
    drone: "T40",
    pilotName: "Sara Lopez",
    scheduledDate: "2026-12-23",
    windMph: 6,
    status: "PLANNED",
  },
  {
    fieldName: "Hilltop Pasture",
    crop: "Pasture",
    productName: "2,4-D herbicide",
    applicationRate: 2,
    areaAcres: 300,
    drone: "T25",
    pilotName: "Tom Becker",
    scheduledDate: "2026-12-18",
    windMph: 8,
    status: "IN_PROGRESS",
  },
  {
    fieldName: "East Quarter",
    crop: "Wheat",
    productName: "Prosaro fungicide",
    applicationRate: 2.25,
    areaAcres: 160,
    drone: "T50",
    pilotName: "Jake Miller",
    scheduledDate: "2026-12-17",
    windMph: 11.5,
    status: "IN_PROGRESS",
  }, // high wind alert
  {
    fieldName: "Creek Side",
    crop: "Corn",
    productName: "Urea foliar fertilizer",
    applicationRate: 4,
    areaAcres: 52.25,
    drone: "T40",
    pilotName: "Sara Lopez",
    scheduledDate: "2026-12-10",
    windMph: 6.5,
    status: "COMPLETED",
  },
  {
    fieldName: "South Field",
    crop: "Other",
    productName: "Cover crop seed mix",
    applicationRate: 1.5,
    areaAcres: 240,
    drone: "T25",
    pilotName: "Tom Becker",
    scheduledDate: "2026-12-05",
    windMph: 12,
    status: "COMPLETED",
  }, // high wind alert, still < 15
];

async function main() {
  for (const d of DRONES) {
    await prisma.droneModel.upsert({ where: { code: d.code }, update: d, create: d });
  }
  for (const name of CROPS) {
    await prisma.crop.upsert({ where: { name }, update: {}, create: { name } });
  }

  // Sample jobs are reset on every run so the seed is repeatable.
  await prisma.sprayJob.deleteMany();

  const crops = new Map((await prisma.crop.findMany()).map((c) => [c.name, c.id]));
  const drones = new Map((await prisma.droneModel.findMany()).map((d) => [d.code, d.id]));

  for (const j of JOBS) {
    await prisma.sprayJob.create({
      data: {
        fieldName: j.fieldName,
        cropId: crops.get(j.crop)!,
        productName: j.productName,
        applicationRate: j.applicationRate,
        areaAcres: j.areaAcres,
        droneModelId: drones.get(j.drone)!,
        pilotName: j.pilotName,
        scheduledDate: new Date(j.scheduledDate),
        windMph: j.windMph,
        status: j.status,
      },
    });
  }

  console.log(`Seeded ${DRONES.length} drone models, ${CROPS.length} crops, ${JOBS.length} jobs.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
