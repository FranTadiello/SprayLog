import type { CropsRepository } from "./crops.repository.js";
import type { CropDto } from "./crops.types.js";

export class CropsService {
  constructor(private readonly repository: CropsRepository) {}

  async list(): Promise<CropDto[]> {
    const rows = await this.repository.findAll();
    return rows.map(({ id, name }) => ({ id, name }));
  }
}
