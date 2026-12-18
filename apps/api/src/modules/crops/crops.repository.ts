import type { Crop, PrismaClient } from "../../generated/prisma/client.js";

export class CropsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findAll(): Promise<Crop[]> {
    return this.prisma.crop.findMany({ orderBy: { id: "asc" } });
  }
}
