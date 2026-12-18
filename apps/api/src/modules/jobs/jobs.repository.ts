import type { JobStatus } from "@spraylog/shared";
import type {
  Crop,
  DroneModel,
  PrismaClient,
} from "../../generated/prisma/client.js";
import type {
  AdvanceJobData,
  CreateJobData,
  JobWithRelations,
  UpdateJobData,
} from "./jobs.types.js";

const withRelations = { crop: true, droneModel: true } as const;

// Soft-deleted rows behave as nonexistent. The filter lives here, in one place, and is spread
// into every query so no caller (or future query) can forget it.
const notDeleted = { deletedAt: null } as const;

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
      where: { ...notDeleted, ...(status ? { status } : {}) },
      include: withRelations,
      // Newest scheduled first; id descending keeps ties deterministic.
      orderBy: [{ scheduledDate: "desc" }, { id: "desc" }],
    });
  }

  findById(id: number): Promise<JobWithRelations | null> {
    return this.prisma.sprayJob.findFirst({
      where: { id, ...notDeleted },
      include: withRelations,
    });
  }

  create(data: CreateJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.create({ data, include: withRelations });
  }

  /** Rejects with Prisma error P2025 when the row no longer exists. */
  update(id: number, data: UpdateJobData): Promise<JobWithRelations> {
    return this.prisma.sprayJob.update({
      where: { id, ...notDeleted },
      data,
      include: withRelations,
    });
  }

  /**
   * Soft delete: stamps `deletedAt`, the row stays in the database. Rejects with Prisma error
   * P2025 when the row does not exist or is already deleted.
   */
  async delete(id: number): Promise<void> {
    await this.prisma.sprayJob.update({
      where: { id, ...notDeleted },
      data: { deletedAt: new Date() },
    });
  }

  /**
   * Writes status (and wind, if given) in one statement, only while the row is still in
   * `from`. Rejects with Prisma error P2025 when no row matches (deleted or already moved).
   */
  updateStatus(
    id: number,
    from: JobStatus,
    data: AdvanceJobData,
  ): Promise<JobWithRelations> {
    return this.prisma.sprayJob.update({
      where: { id, status: from, ...notDeleted },
      data,
      include: withRelations,
    });
  }
}
