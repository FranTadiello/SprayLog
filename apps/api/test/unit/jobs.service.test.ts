import type { CreateJobInput } from "@spraylog/shared";
import { describe, expect, it, vi } from "vitest";
import { ValidationError } from "../../src/errors/app-error.js";
import type { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";
import { JobsService } from "../../src/modules/jobs/jobs.service.js";

const input = (overrides: Partial<CreateJobInput> = {}): CreateJobInput => ({
  fieldName: "North 40",
  crop: "Wheat",
  productName: "Glyphosate",
  pilotName: "Jane Doe",
  droneModel: "T25",
  applicationRate: 2.5,
  areaAcres: 100,
  scheduledDate: "2026-12-31",
  windMph: 5,
  ...overrides,
});

function setup(opts: { crop?: boolean; drone?: boolean; createError?: Error } = {}) {
  const { crop = true, drone = true, createError } = opts;
  const repo = {
    findCropByName: vi.fn(async (name: string) => (crop ? { id: 11, name } : null)),
    findDroneModelByCode: vi.fn(async (code: string) =>
      drone ? { id: 22, code, name: `Agras ${code}`, tankGal: 5.3 } : null,
    ),
    create: vi.fn(async (data: Record<string, unknown>) => {
      if (createError) throw createError;
      return {
        id: 1,
        ...data,
        status: "PLANNED",
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        crop: { id: 11, name: "Wheat" },
        droneModel: { id: 22, code: "T25", name: "Agras T25", tankGal: 5.3 },
      };
    }),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

const caught = (p: Promise<unknown>) =>
  p.then(
    () => null,
    (e: unknown) => e,
  );

describe("JobsService.create", () => {
  it("looks up crop and drone by the given name/code", async () => {
    const { repo, service } = setup();
    await service.create(input());
    expect(repo.findCropByName).toHaveBeenCalledWith("Wheat");
    expect(repo.findDroneModelByCode).toHaveBeenCalledWith("T25");
  });

  it("creates with resolved ids and the input values", async () => {
    const { repo, service } = setup();
    await service.create(input());
    expect(repo.create).toHaveBeenCalledTimes(1);
    const data = repo.create.mock.calls[0]![0];
    expect(data).toMatchObject({
      fieldName: "North 40",
      cropId: 11,
      droneModelId: 22,
      productName: "Glyphosate",
      pilotName: "Jane Doe",
      applicationRate: 2.5,
      areaAcres: 100,
      windMph: 5,
    });
    expect(data).not.toHaveProperty("crop");
    expect(data).not.toHaveProperty("droneModel");
  });

  it("never lets a status in the input reach the repository (DB default is PLANNED)", async () => {
    const { repo, service } = setup();
    await service.create({ ...input(), status: "COMPLETED" } as CreateJobInput);
    expect(repo.create.mock.calls[0]![0]).not.toHaveProperty("status");
  });

  it("returns the mapped DTO with status PLANNED", async () => {
    const { service } = setup();
    const dto = await service.create(input());
    expect(dto).toMatchObject({ id: 1, status: "PLANNED", crop: "Wheat", totalGal: 250, tankLoads: 48 });
  });

  it("converts scheduledDate to a UTC-midnight Date", async () => {
    const { repo, service } = setup();
    await service.create(input({ scheduledDate: "2026-12-31" }));
    const date = repo.create.mock.calls[0]![0].scheduledDate as Date;
    expect(date).toBeInstanceOf(Date);
    expect(date.toISOString()).toBe("2026-12-31T00:00:00.000Z");
  });

  it("stores undefined windMph as null", async () => {
    const { repo, service } = setup();
    const rest = input();
    delete (rest as { windMph?: unknown }).windMph;
    await service.create(rest);
    expect(repo.create.mock.calls[0]![0].windMph).toBeNull();
  });

  it("keeps windMph 0 (not coerced to null)", async () => {
    const { repo, service } = setup();
    await service.create(input({ windMph: 0 }));
    expect(repo.create.mock.calls[0]![0].windMph).toBe(0);
  });

  it("stores explicit null windMph as null", async () => {
    const { repo, service } = setup();
    await service.create(input({ windMph: null }));
    expect(repo.create.mock.calls[0]![0].windMph).toBeNull();
  });

  describe("missing reference data", () => {
    it("throws a 422 ValidationError with a crop detail only", async () => {
      const { repo, service } = setup({ crop: false });
      const err = (await caught(service.create(input()))) as ValidationError;
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.statusCode).toBe(422);
      expect(err.code).toBe("VALIDATION_ERROR");
      expect(err.details?.map((d) => d.field)).toEqual(["crop"]);
      expect(err.details![0]!.message).toContain("Wheat");
      expect(repo.create).not.toHaveBeenCalled();
    });

    it("throws a ValidationError with a droneModel detail only", async () => {
      const { repo, service } = setup({ drone: false });
      const err = (await caught(service.create(input()))) as ValidationError;
      expect(err).toBeInstanceOf(ValidationError);
      expect(err.details?.map((d) => d.field)).toEqual(["droneModel"]);
      expect(err.details![0]!.message).toContain("T25");
      expect(repo.create).not.toHaveBeenCalled();
    });

    it("reports both details when both are missing", async () => {
      const { repo, service } = setup({ crop: false, drone: false });
      const err = (await caught(service.create(input()))) as ValidationError;
      expect(err.details?.map((d) => d.field)).toEqual(["crop", "droneModel"]);
      expect(repo.create).not.toHaveBeenCalled();
    });
  });

  it("propagates repository create errors unchanged", async () => {
    const boom = new Error("db down");
    const { service } = setup({ createError: boom });
    expect(await caught(service.create(input()))).toBe(boom);
  });

  it("propagates lookup errors and does not create", async () => {
    const { repo, service } = setup();
    repo.findCropByName.mockRejectedValueOnce(new Error("lookup failed"));
    await expect(service.create(input())).rejects.toThrow("lookup failed");
    expect(repo.create).not.toHaveBeenCalled();
  });
});
