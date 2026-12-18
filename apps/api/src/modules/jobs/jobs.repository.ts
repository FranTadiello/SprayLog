import type { JobStatus } from "@spraylog/shared";
import type { Crop, DroneModel, PrismaClient } from "../../generated/prisma/client.js";
import type { AdvanceJobData, CreateJobData, JobWithRelations, UpdateJobData } from "./jobs.types.js";

const withRelations = { crop: true, droneModel: true } as const;

export class JobsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  findCropByName(name: string): Promise<Crop | null> {
    return this.prisma.crop.findUnique({ where: { name } });
  }

  findDroneModelByCode(code: string): Promise<DroneModel | null> {
    return this.prisma.droneModel.findUnique({ where: { code } });
  }

  findAll(status?: JobStatus): Promise<JobWithRelations[]> {
    return this.prisma.sprayJob.findMany({
      where: status ? { status } : undefined,
      include: withRelations,
      // Newest scheduled first; id descending keeps ties deterministic.
      orderBy: [{ scheduledDate: "desc" }, { id: "desc" }],
    });
  }

  findById(id: number): Promise<JobWithRelations | null> {
    return this.prisma.sprayJob.findUnique({ where: { id }, include: withRelations });
  }

  create(data: CreateJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.create({ data, include: withRelations });
  }

  /** Rejects with Prisma error P2025 when the row no longer exists. */
  update(id: number, data: UpdateJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.update({ where: { id }, data, include: withRelations });
  }

  /** Rejects with Prisma error P2025 when the row no longer exists. */
  async delete(id: number): Promise<void> {
    await this.prisma.sprayJob.delete({ where: { id } });
  }

  /**
   * Writes status (and wind, if given) in one statement, only while the row is still in
   * `from`. Rejects with Prisma error P2025 when no row matches (deleted or already moved).
   */
  updateStatus(id: number, from: JobStatus, data: AdvanceJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.update({
      where: { id, status: from },
      data,
      include: withRelations,
    });
  }
}
