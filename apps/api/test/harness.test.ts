import type { FastifyInstance } from "fastify";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildTestApp, createJob, resetDatabase, seedReferenceData } from "./helpers/index.js";

describe("integration harness", () => {
  let app: FastifyInstance;
  beforeAll(async () => {
    app = await buildTestApp();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(async () => {
    await resetDatabase(app.prisma);
    await seedReferenceData(app.prisma);
  });

  it("seeds 3 drone models with the expected tank sizes", async () => {
    const drones = await app.prisma.droneModel.findMany({ orderBy: { id: "asc" } });
    expect(drones.map((d) => [d.code, d.tankGal])).toEqual([
      ["T50", 10.5],
      ["T40", 10.5],
      ["T25", 5.3],
    ]);
  });

  it("seeds 5 crops", async () => {
    const crops = await app.prisma.crop.findMany({ orderBy: { id: "asc" } });
    expect(crops.map((c) => c.name)).toEqual(["Corn", "Soybeans", "Wheat", "Pasture", "Other"]);
  });

  it("createJob inserts a valid job and accepts overrides", async () => {
    const job = await createJob(app.prisma, { fieldName: "Custom", droneCode: "T25", windMph: 7 });
    expect(job).toMatchObject({ fieldName: "Custom", windMph: 7, status: "PLANNED" });
    expect(await app.prisma.sprayJob.count()).toBe(1);
  });

  it("resetDatabase empties all tables and restarts ids", async () => {
    await createJob(app.prisma);
    await resetDatabase(app.prisma);

    expect(await app.prisma.sprayJob.count()).toBe(0);
    expect(await app.prisma.crop.count()).toBe(0);
    expect(await app.prisma.droneModel.count()).toBe(0);

    await seedReferenceData(app.prisma);
    const first = await app.prisma.crop.findFirstOrThrow({ orderBy: { id: "asc" } });
    expect(first.id).toBe(1);
  });

  it("starts every test from a clean state (no leftover jobs)", async () => {
    expect(await app.prisma.sprayJob.count()).toBe(0);
  });
});
