import type { Crop, DroneModel, PrismaClient } from "../../generated/prisma/client.js";
import type { CreateJobData, JobWithRelations } from "./jobs.types.js";

const withRelations = { crop: true, droneModel: true } as const;

export class JobsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findCropByName(name: string): Promise<Crop | null> {
    return this.prisma.crop.findUnique({ where: { name } });
  }

  findDroneModelByCode(code: string): Promise<DroneModel | null> {
    return this.prisma.droneModel.findUnique({ where: { code } });
  }

  create(data: CreateJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.create({ data, include: withRelations });
  }
}
