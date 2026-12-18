import { describe, expect, it, vi } from "vitest";
import type { CropsRepository } from "../../src/modules/crops/crops.repository.js";
import { CropsService } from "../../src/modules/crops/crops.service.js";

const fakeRepo = (findAll: () => Promise<unknown[]>) =>
  ({ findAll: vi.fn(findAll) }) as unknown as CropsRepository;

describe("CropsService.list", () => {
  it("maps rows to DTOs with only id and name", async () => {
    const service = new CropsService(
      fakeRepo(async () => [{ id: 1, name: "Corn", createdAt: new Date(), extra: "x" }]),
    );
    const result = await service.list();
    expect(result).toEqual([{ id: 1, name: "Corn" }]);
    expect(Object.keys(result[0]!).sort()).toEqual(["id", "name"]);
  });

  it("preserves the repository order", async () => {
    const service = new CropsService(
      fakeRepo(async () => [
        { id: 3, name: "Wheat" },
        { id: 1, name: "Corn" },
        { id: 2, name: "Soybeans" },
      ]),
    );
    expect((await service.list()).map((c) => c.name)).toEqual(["Wheat", "Corn", "Soybeans"]);
  });

  it("returns [] for an empty repository", async () => {
    const service = new CropsService(fakeRepo(async () => []));
    expect(await service.list()).toEqual([]);
  });

  it("propagates repository errors", async () => {
    const service = new CropsService(
      fakeRepo(async () => {
        throw new Error("db down");
      }),
    );
    await expect(service.list()).rejects.toThrow("db down");
  });
});
