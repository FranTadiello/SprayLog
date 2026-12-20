import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";
import { assertSeedJobsReachable, JOBS } from "./seed-jobs.js";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DRONES = [
  { code: "T50", name: "Agras T50", tankGal: 10.5 },
  { code: "T40", name: "Agras T40", tankGal: 10.5 },
  { code: "T25", name: "Agras T25", tankGal: 5.3 },
];

const CROPS = ["Corn", "Soybeans", "Wheat", "Pasture", "Other"];

async function main() {
  assertSeedJobsReachable(JOBS);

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
