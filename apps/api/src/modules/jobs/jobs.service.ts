import {
  assertCanAdvance,
  assertCanEdit,
  InvalidStatusTransitionError,
  nextStatus,
  resolveEffectiveWind,
  type AdvanceJobInput,
  type CreateJobInput,
  type ListJobsQuery,
  type UpdateJobInput,
} from "@spraylog/shared";
import { NotFoundError, ValidationError } from "../../errors/app-error.js";
import { Prisma } from "../../generated/prisma/client.js";
import { toJobDto } from "./jobs.mapper.js";
import type { JobsRepository } from "./jobs.repository.js";
import type { JobDto, UpdateJobData } from "./jobs.types.js";

export class JobsService {
  constructor(private readonly repository: JobsRepository) {}

  async list(query: ListJobsQuery): Promise<JobDto[]> {
    const rows = await this.repository.findAll(query.status);
    return rows.map(toJobDto);
  }

  async getById(id: number): Promise<JobDto> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw notFound(id);
    }
    return toJobDto(row);
  }

  async create(input: CreateJobInput): Promise<JobDto> {
    const [crop, droneModel] = await Promise.all([
      this.repository.findCropByName(input.crop),
      this.repository.findDroneModelByCode(input.droneModel),
    ]);

    const details = [
      ...(crop ? [] : [{ field: "crop", message: `Unknown crop "${input.crop}".` }]),
      ...(droneModel
        ? []
        : [{ field: "droneModel", message: `Unknown drone model "${input.droneModel}".` }]),
    ];
    if (!crop || !droneModel) {
      throw new ValidationError("Validation failed.", details);
    }

    const row = await this.repository.create({
      fieldName: input.fieldName,
      cropId: crop.id,
      productName: input.productName,
      applicationRate: input.applicationRate,
      areaAcres: input.areaAcres,
      droneModelId: droneModel.id,
      pilotName: input.pilotName,
      scheduledDate: new Date(`${input.scheduledDate}T00:00:00.000Z`),
      windMph: input.windMph ?? null,
    });
    return toJobDto(row);
  }

  /**
   * Order of checks (the controller has already validated the id, then the body):
   * job lookup (404) -> assertCanEdit (409 for COMPLETED) -> reference lookups (422)
   * -> update. Only the provided fields are written; status is never touched.
   */
  async update(id: number, input: UpdateJobInput): Promise<JobDto> {
    const current = await this.repository.findById(id);
    if (!current) {
      throw notFound(id);
    }
    assertCanEdit(current);

    const { crop: cropName, droneModel: droneModelCode, scheduledDate, ...fields } = input;
    const [crop, droneModel] = await Promise.all([
      cropName === undefined ? undefined : this.repository.findCropByName(cropName),
      droneModelCode === undefined
        ? undefined
        : this.repository.findDroneModelByCode(droneModelCode),
    ]);

    const details = [
      ...(crop === null ? [{ field: "crop", message: `Unknown crop "${cropName}".` }] : []),
      ...(droneModel === null
        ? [{ field: "droneModel", message: `Unknown drone model "${droneModelCode}".` }]
        : []),
    ];
    if (details.length > 0) {
      throw new ValidationError("Validation failed.", details);
    }

    const data: UpdateJobData = {
      ...fields,
      ...(crop && { cropId: crop.id }),
      ...(droneModel && { droneModelId: droneModel.id }),
      ...(scheduledDate !== undefined && {
        scheduledDate: new Date(`${scheduledDate}T00:00:00.000Z`),
      }),
    };

    try {
      return toJobDto(await this.repository.update(id, data));
    } catch (error) {
      // The row was deleted between the lookup and the update.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw notFound(id);
      }
      throw error;
    }
  }

  /**
   * Order of checks: job lookup (404) -> next status computed by the server (409 when already
   * COMPLETED) -> assertCanAdvance with the effective wind (409/422) -> one conditional write.
   * The body wind, if any, is saved together with the new status, never on its own.
   */
  async advance(id: number, input: AdvanceJobInput): Promise<JobDto> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw notFound(id);
    }

    const to = nextStatus(row.status);
    if (to === null) {
      // Nothing follows COMPLETED: report it as a self-transition.
      throw new InvalidStatusTransitionError(row.status, row.status);
    }
    assertCanAdvance(row, to, resolveEffectiveWind(row.windMph, input.windMph));

    try {
      const updated = await this.repository.updateStatus(id, row.status, {
        status: to,
        ...(input.windMph !== undefined && { windMph: input.windMph }),
      });
      return toJobDto(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        // No row in the expected status: it was deleted, or a concurrent advance won.
        const latest = await this.repository.findById(id);
        if (!latest) {
          throw notFound(id);
        }
        throw new InvalidStatusTransitionError(latest.status, to);
      }
      throw error;
    }
  }

  /** Allowed for every status. One atomic soft delete; a missing or already-deleted row is a 404. */
  async delete(id: number): Promise<void> {
    try {
      await this.repository.delete(id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw notFound(id);
      }
      throw error;
    }
  }
}

function notFound(id: number): NotFoundError {
  return new NotFoundError(`Job ${id} not found.`);
}
