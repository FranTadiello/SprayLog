import { describe, expect, it, vi } from "vitest";
import type { DroneModelsRepository } from "../../src/modules/drone-models/drone-models.repository.js";
import { DroneModelsService } from "../../src/modules/drone-models/drone-models.service.js";

const fakeRepo = (findAll: () => Promise<unknown[]>) =>
  ({ findAll: vi.fn(findAll) }) as unknown as DroneModelsRepository;

describe("DroneModelsService.list", () => {
  it("maps rows to DTOs with only id, code, name and tankGal", async () => {
    const service = new DroneModelsService(
      fakeRepo(async () => [
        { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5, createdAt: new Date(), extra: "x" },
      ]),
    );
    const result = await service.list();
    expect(result).toEqual([{ id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 }]);
    expect(Object.keys(result[0]!).sort()).toEqual(["code", "id", "name", "tankGal"]);
  });

  it("preserves the repository order", async () => {
    const service = new DroneModelsService(
      fakeRepo(async () => [
        { id: 3, code: "C", name: "c", tankGal: 1 },
        { id: 1, code: "A", name: "a", tankGal: 2 },
        { id: 2, code: "B", name: "b", tankGal: 3 },
      ]),
    );
    expect((await service.list()).map((d) => d.id)).toEqual([3, 1, 2]);
  });

  it("returns [] for an empty repository", async () => {
    const service = new DroneModelsService(fakeRepo(async () => []));
    expect(await service.list()).toEqual([]);
  });

  it("propagates repository errors", async () => {
    const service = new DroneModelsService(
      fakeRepo(async () => {
        throw new Error("db down");
      }),
    );
    await expect(service.list()).rejects.toThrow("db down");
  });
});
