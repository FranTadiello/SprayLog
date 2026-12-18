import type { CreateJobInput, ListJobsQuery } from "@spraylog/shared";
import { NotFoundError, ValidationError } from "../../errors/app-error.js";
import { toJobDto } from "./jobs.mapper.js";
import type { JobsRepository } from "./jobs.repository.js";
import type { JobDto } from "./jobs.types.js";

export class JobsService {
  constructor(private readonly repository: JobsRepository) {}

  async list(query: ListJobsQuery): Promise<JobDto[]> {
    const rows = await this.repository.findAll(query.status);
    return rows.map(toJobDto);
  }

  async getById(id: number): Promise<JobDto> {
    const row = await this.repository.findById(id);
    if (!row) {
      throw new NotFoundError(`Job ${id} not found.`);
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
}
