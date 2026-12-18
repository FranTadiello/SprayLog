import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../src/errors/app-error.js";
import { toJobDto } from "../../src/modules/jobs/jobs.mapper.js";
import type { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";
import { JobsService } from "../../src/modules/jobs/jobs.service.js";

const row = (id: number, overrides: Record<string, unknown> = {}) => ({
  id,
  fieldName: `Field ${id}`,
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: new Date("2026-12-22T00:00:00.000Z"),
  windMph: 12 as number | null,
  status: "PLANNED",
  cropId: 1,
  droneModelId: 1,
  createdAt: new Date("2026-12-01T10:00:00.000Z"),
  updatedAt: new Date("2026-12-02T10:00:00.000Z"),
  crop: { id: 1, name: "Corn" },
  droneModel: { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 },
  ...overrides,
});

function setup(result: unknown, error?: Error) {
  const repo = {
    findById: vi.fn(async () => {
      if (error) throw error;
      return result;
    }),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

describe("JobsService.getById", () => {
  it("returns the row mapped through toJobDto", async () => {
    const r = row(7);
    const { service } = setup(r);
    const dto = await service.getById(7);
    expect(dto).toEqual(toJobDto(r as never));
    expect(dto).toMatchObject({ id: 7, crop: "Corn", totalGal: 250, tankLoads: 24, highWind: true });
  });

  it("passes the id through to the repository, once", async () => {
    const { repo, service } = setup(row(123));
    await service.getById(123);
    expect(repo.findById).toHaveBeenCalledTimes(1);
    expect(repo.findById).toHaveBeenCalledWith(123);
  });

  it("throws NotFoundError with the exact message when the repository returns null", async () => {
    const { service } = setup(null);
    const err = await service.getById(999999).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.message).toBe("Job 999999 not found.");
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe("NOT_FOUND");
  });

  it("includes the max Int id in the not-found message", async () => {
    const { service } = setup(null);
    await expect(service.getById(2147483647)).rejects.toThrow("Job 2147483647 not found.");
  });

  it("propagates repository errors unchanged (not as NotFoundError)", async () => {
    const boom = new Error("db down");
    const { service } = setup(null, boom);
    const err = await service.getById(1).catch((e) => e);
    expect(err).toBe(boom);
    expect(err).not.toBeInstanceOf(NotFoundError);
  });
});
