import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../src/errors/app-error.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";
import { JobsService } from "../../src/modules/jobs/jobs.service.js";

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("prisma error", { code, clientVersion: "test" });

function setup(deleteImpl: (id: number) => Promise<void> = async () => undefined) {
  const repo = {
    delete: vi.fn(deleteImpl),
    findById: vi.fn(),
    findCropByName: vi.fn(),
    findDroneModelByCode: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

describe("JobsService.delete", () => {
  it("calls repository.delete exactly once with the id and resolves undefined", async () => {
    const { repo, service } = setup();
    await expect(service.delete(7)).resolves.toBeUndefined();
    expect(repo.delete).toHaveBeenCalledTimes(1);
    expect(repo.delete).toHaveBeenCalledWith(7);
  });

  it("never reads the job (no status restriction) nor touches crop/drone lookups", async () => {
    const { repo, service } = setup();
    await service.delete(7);
    expect(repo.findById).not.toHaveBeenCalled();
    expect(repo.findCropByName).not.toHaveBeenCalled();
    expect(repo.findDroneModelByCode).not.toHaveBeenCalled();
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  it("converts Prisma P2025 into NotFoundError with the exact message", async () => {
    const { service } = setup(async () => {
      throw prismaError("P2025");
    });
    const err = await service.delete(42).catch((e) => e);
    expect(err).toBeInstanceOf(NotFoundError);
    expect(err.message).toBe("Job 42 not found.");
  });

  it("does not convert a plain { code: 'P2025' } object (production checks instanceof)", async () => {
    const plain = { code: "P2025" };
    const { service } = setup(async () => {
      throw plain;
    });
    await expect(service.delete(1)).rejects.toBe(plain);
  });

  it("rethrows other Prisma errors unchanged", async () => {
    const error = prismaError("P2003");
    const { service } = setup(async () => {
      throw error;
    });
    await expect(service.delete(1)).rejects.toBe(error);
  });

  it("rethrows generic errors unchanged", async () => {
    const error = new Error("connection lost");
    const { service } = setup(async () => {
      throw error;
    });
    await expect(service.delete(1)).rejects.toBe(error);
  });
});

describe("JobsRepository.delete", () => {
  it("calls prisma.sprayJob.delete with { where: { id } }", async () => {
    const del = vi.fn(async () => ({}));
    const repository = new JobsRepository({ sprayJob: { delete: del } } as never);
    await expect(repository.delete(9)).resolves.toBeUndefined();
    expect(del).toHaveBeenCalledTimes(1);
    expect(del).toHaveBeenCalledWith({ where: { id: 9 } });
  });
});
