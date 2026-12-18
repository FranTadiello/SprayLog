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
  it("soft-deletes: prisma.sprayJob.update with { where: { id, deletedAt: null }, data: { deletedAt: Date } }", async () => {
    const update = vi.fn(async (_args: unknown) => ({}));
    const del = vi.fn();
    const repository = new JobsRepository({ sprayJob: { update, delete: del } } as never);
    const before = Date.now();
    await expect(repository.delete(9)).resolves.toBeUndefined();
    const after = Date.now();
    expect(update).toHaveBeenCalledTimes(1);
    const args = update.mock.calls[0]![0] as {
      where: unknown;
      data: { deletedAt: Date };
    };
    expect(args.where).toEqual({ id: 9, deletedAt: null });
    expect(Object.keys(args.data)).toEqual(["deletedAt"]);
    expect(args.data.deletedAt).toBeInstanceOf(Date);
    expect(args.data.deletedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(args.data.deletedAt.getTime()).toBeLessThanOrEqual(after);
    expect(del).not.toHaveBeenCalled(); // never a physical delete
  });

  it("propagates the Prisma rejection (P2025) from update unchanged", async () => {
    const error = prismaError("P2025");
    const update = vi.fn(async () => {
      throw error;
    });
    const repository = new JobsRepository({ sprayJob: { update } } as never);
    await expect(repository.delete(9)).rejects.toBe(error);
  });
});
