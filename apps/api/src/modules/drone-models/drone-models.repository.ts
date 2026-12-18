import type { DroneModel, PrismaClient } from "../../generated/prisma/client.js";

export class DroneModelsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAll(): Promise<DroneModel[]> {
    return this.prisma.droneModel.findMany({ orderBy: { id: "asc" } });
  }
}
