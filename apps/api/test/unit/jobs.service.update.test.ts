import { JobNotEditableError } from "@spraylog/shared";
import { describe, expect, it, vi } from "vitest";
import { NotFoundError, ValidationError } from "../../src/errors/app-error.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import { toJobDto } from "../../src/modules/jobs/jobs.mapper.js";
import type { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";
import { JobsService } from "../../src/modules/jobs/jobs.service.js";

const row = (overrides: Record<string, unknown> = {}) => ({
  id: 7,
  fieldName: "Field 7",
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: new Date("2026-12-22T00:00:00.000Z"),
  windMph: 5 as number | null,
  status: "PLANNED",
  cropId: 1,
  droneModelId: 1,
  createdAt: new Date("2026-12-01T10:00:00.000Z"),
  updatedAt: new Date("2026-12-02T10:00:00.000Z"),
  crop: { id: 1, name: "Corn" },
  droneModel: { id: 1, code: "T50", name: "Agras T50", tankGal: 10.5 },
  ...overrides,
});

interface Opts {
  current?: unknown;
  crop?: unknown;
  drone?: unknown;
  updateError?: Error;
  updated?: unknown;
}

function setup(opts: Opts = {}) {
  const repo = {
    findById: vi.fn(async (_id: number) => ("current" in opts ? opts.current : row())),
    findCropByName: vi.fn(async (_n: string) =>
      "crop" in opts ? opts.crop : { id: 3, name: "Wheat" },
    ),
    findDroneModelByCode: vi.fn(async (_c: string) =>
      "drone" in opts ? opts.drone : { id: 2, code: "T25", name: "Agras T25", tankGal: 5.3 },
    ),
    update: vi.fn(async (_id: number, _data: Record<string, unknown>) => {
      if (opts.updateError) throw opts.updateError;
      return "updated" in opts ? opts.updated : row();
    }),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("prisma error", { code, clientVersion: "test" });

describe("JobsService.update", () => {
  it("passes only the provided fields to the repository", async () => {
    const { repo, service } = setup();
    await service.update(7, { fieldName: "New", applicationRate: 3 });
    expect(repo.update).toHaveBeenCalledTimes(1);
    expect(repo.update).toHaveBeenCalledWith(7, { fieldName: "New", applicationRate: 3 });
    expect(repo.findCropByName).not.toHaveBeenCalled();
    expect(repo.findDroneModelByCode).not.toHaveBeenCalled();
  });

  it("resolves crop and droneModel to ids and builds a UTC-midnight Date", async () => {
    const { repo, service } = setup();
    await service.update(7, { crop: "Wheat", droneModel: "T25", scheduledDate: "2026-12-31" });
    expect(repo.findCropByName).toHaveBeenCalledWith("Wheat");
    expect(repo.findDroneModelByCode).toHaveBeenCalledWith("T25");
    const [id, data] = repo.update.mock.calls[0]!;
    expect(id).toBe(7);
    expect(data).toEqual({
      cropId: 3,
      droneModelId: 2,
      scheduledDate: new Date("2026-12-31T00:00:00.000Z"),
    });
    expect(data).not.toHaveProperty("crop");
    expect(data).not.toHaveProperty("droneModel");
  });

  it("forwards windMph: null as null and windMph: 0 as 0", async () => {
    const { repo, service } = setup();
    await service.update(7, { windMph: null });
    expect(repo.update).toHaveBeenLastCalledWith(7, { windMph: null });
    await service.update(7, { windMph: 0 });
    expect(repo.update).toHaveBeenLastCalledWith(7, { windMph: 0 });
  });

  it("never includes status in the data sent to the repository", async () => {
    const { repo, service } = setup();
    await service.update(7, {
      fieldName: "N",
      crop: "Wheat",
      droneModel: "T25",
      scheduledDate: "2027-01-01",
      windMph: 1,
    });
    expect(repo.update.mock.calls[0]![1]).not.toHaveProperty("status");
  });

  it("throws NotFoundError when the job does not exist, and never updates", async () => {
    const { repo, service } = setup({ current: null });
    const err = await service.update(55, { fieldName: "New" }).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.message).toBe("Job 55 not found.");
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.findCropByName).not.toHaveBeenCalled();
  });

  it("throws JobNotEditableError for a COMPLETED row, without lookups or update", async () => {
    const { repo, service } = setup({ current: row({ status: "COMPLETED" }) });
    const err = await service.update(7, { crop: "Wheat", droneModel: "T25" }).catch((e) => e);
    expect(err).toBeInstanceOf(JobNotEditableError);
    expect(err.message).toBe("Completed jobs cannot be edited.");
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.findCropByName).not.toHaveBeenCalled();
    expect(repo.findDroneModelByCode).not.toHaveBeenCalled();
  });

  it.each(["PLANNED", "IN_PROGRESS"])("allows editing a %s row", async (status) => {
    const { repo, service } = setup({ current: row({ status }) });
    await service.update(7, { fieldName: "New" });
    expect(repo.update).toHaveBeenCalledTimes(1);
  });

  describe("missing reference rows -> ValidationError 422", () => {
    it("crop only", async () => {
      const { repo, service } = setup({ crop: null });
      const err = await service.update(7, { crop: "Wheat", droneModel: "T25" }).catch((e) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.statusCode).toBe(422);
      expect(err.details).toEqual([{ field: "crop", message: 'Unknown crop "Wheat".' }]);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("drone only", async () => {
      const { repo, service } = setup({ drone: null });
      const err = await service.update(7, { crop: "Wheat", droneModel: "T25" }).catch((e) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.details).toEqual([{ field: "droneModel", message: 'Unknown drone model "T25".' }]);
      expect(repo.update).not.toHaveBeenCalled();
    });

    it("both", async () => {
      const { repo, service } = setup({ crop: null, drone: null });
      const err = await service.update(7, { crop: "Wheat", droneModel: "T25" }).catch((e) => e);
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.details).toEqual([
        { field: "crop", message: 'Unknown crop "Wheat".' },
        { field: "droneModel", message: 'Unknown drone model "T25".' },
      ]);
      expect(repo.update).not.toHaveBeenCalled();
    });
  });

  it("converts a Prisma P2025 from update into NotFoundError", async () => {
    const { service } = setup({ updateError: prismaError("P2025") });
    const err = await service.update(7, { fieldName: "New" }).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.message).toBe("Job 7 not found.");
  });

  it("propagates other repository errors from update", async () => {
    const boom = new Error("db down");
    const { service } = setup({ updateError: boom });
    await expect(service.update(7, { fieldName: "New" })).rejects.toBe(boom);
  });

  it("propagates other Prisma error codes unchanged", async () => {
    const other = prismaError("P2002");
    const { service } = setup({ updateError: other });
    await expect(service.update(7, { fieldName: "New" })).rejects.toBe(other);
  });

  it("returns the updated row mapped through toJobDto", async () => {
    const updated = row({ fieldName: "After", windMph: 12 });
    const { service } = setup({ updated });
    const dto = await service.update(7, { fieldName: "After" });
    expect(dto).toEqual(toJobDto(updated as never));
    expect(dto).toMatchObject({ fieldName: "After", highWind: true });
  });
});
