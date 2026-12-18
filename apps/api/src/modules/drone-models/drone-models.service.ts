import type { DroneModelsRepository } from "./drone-models.repository.js";
import type { DroneModelDto } from "./drone-models.types.js";

export class DroneModelsService {
  constructor(private readonly repository: DroneModelsRepository) {}

  async list(): Promise<DroneModelDto[]> {
    const rows = await this.repository.findAll();
    return rows.map(({ id, code, name, tankGal }) => ({ id, code, name, tankGal }));
  }
}
