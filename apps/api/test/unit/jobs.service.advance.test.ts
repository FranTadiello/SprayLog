import { InvalidStatusTransitionError, WindRequiredError, WindTooHighError } from "@spraylog/shared";
import { describe, expect, it, vi } from "vitest";
import { NotFoundError } from "../../src/errors/app-error.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import { toJobDto } from "../../src/modules/jobs/jobs.mapper.js";
import { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";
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

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError("prisma error", { code, clientVersion: "test" });

function setup(
  opts: {
    current?: unknown;
    reread?: unknown[];
    updateError?: Error;
    updated?: unknown;
  } = {},
) {
  const finds = [("current" in opts ? opts.current : row()), ...(opts.reread ?? [])];
  const repo = {
    findById: vi.fn(async (_id: number) => (finds.length > 1 ? finds.shift() : finds[0])),
    updateStatus: vi.fn(async (_id: number, _from: string, _data: Record<string, unknown>) => {
      if (opts.updateError) throw opts.updateError;
      return "updated" in opts ? opts.updated : row({ status: "IN_PROGRESS" });
    }),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

describe("JobsService.advance", () => {
  it("computes the target server-side for each status", async () => {
    for (const [from, to, windMph] of [
      ["PLANNED", "IN_PROGRESS", null],
      ["IN_PROGRESS", "COMPLETED", 5],
    ] as const) {
      const { repo, service } = setup({ current: row({ status: from, windMph }) });
      await service.advance(7, {});
      expect(repo.updateStatus).toHaveBeenCalledWith(7, from, { status: to });
    }
  });

  it("writes exactly { status } when no body wind is sent", async () => {
    const { repo, service } = setup();
    await service.advance(7, {});
    expect(repo.updateStatus).toHaveBeenCalledTimes(1);
    const data = repo.updateStatus.mock.calls[0]![2];
    expect(data).toEqual({ status: "IN_PROGRESS" });
    expect(Object.keys(data)).toEqual(["status"]);
  });

  it("writes { status, windMph } when the body wind is sent", async () => {
    const { repo, service } = setup();
    await service.advance(7, { windMph: 12 });
    expect(repo.updateStatus).toHaveBeenCalledWith(7, "PLANNED", { status: "IN_PROGRESS", windMph: 12 });
  });

  it("writes a body wind of 0 (zero counts as sent)", async () => {
    const { repo, service } = setup({ current: row({ status: "IN_PROGRESS", windMph: null }) });
    await service.advance(7, { windMph: 0 });
    expect(repo.updateStatus).toHaveBeenCalledWith(7, "IN_PROGRESS", { status: "COMPLETED", windMph: 0 });
  });

  it("uses the body wind, not the stored one, for the completion rule", async () => {
    const { repo, service } = setup({ current: row({ status: "IN_PROGRESS", windMph: 20 }) });
    await service.advance(7, { windMph: 5 });
    expect(repo.updateStatus).toHaveBeenCalledWith(7, "IN_PROGRESS", { status: "COMPLETED", windMph: 5 });
  });

  it("maps the updated row with toJobDto", async () => {
    const updated = row({ status: "IN_PROGRESS", windMph: 12 });
    const { service } = setup({ updated });
    expect(await service.advance(7, { windMph: 12 })).toEqual(toJobDto(updated as never));
  });

  describe("never writes when the rules reject", () => {
    it("WIND_REQUIRED", async () => {
      const { repo, service } = setup({ current: row({ status: "IN_PROGRESS", windMph: null }) });
      await expect(service.advance(7, {})).rejects.toBeInstanceOf(WindRequiredError);
      expect(repo.updateStatus).not.toHaveBeenCalled();
    });

    it.each([15, 15.01])("WIND_TOO_HIGH (body wind %s)", async (windMph) => {
      const { repo, service } = setup({ current: row({ status: "IN_PROGRESS", windMph: 5 }) });
      await expect(service.advance(7, { windMph })).rejects.toBeInstanceOf(WindTooHighError);
      expect(repo.updateStatus).not.toHaveBeenCalled();
    });

    it("WIND_TOO_HIGH (stored wind)", async () => {
      const { repo, service } = setup({ current: row({ status: "IN_PROGRESS", windMph: 20 }) });
      await expect(service.advance(7, {})).rejects.toBeInstanceOf(WindTooHighError);
      expect(repo.updateStatus).not.toHaveBeenCalled();
    });

    it("COMPLETED self-transition", async () => {
      const { repo, service } = setup({ current: row({ status: "COMPLETED", windMph: 5 }) });
      const error = await service.advance(7, { windMph: 1 }).catch((e) => e);
      expect(error).toBeInstanceOf(InvalidStatusTransitionError);
      expect(error).toMatchObject({ from: "COMPLETED", to: "COMPLETED" });
      expect(repo.updateStatus).not.toHaveBeenCalled();
    });
  });

  it("throws NotFoundError when findById returns null", async () => {
    const { repo, service } = setup({ current: null });
    await expect(service.advance(7, {})).rejects.toThrow(new NotFoundError("Job 7 not found."));
    expect(repo.updateStatus).not.toHaveBeenCalled();
  });

  describe("P2025 from updateStatus", () => {
    it("row gone on re-read -> NotFoundError", async () => {
      const { repo, service } = setup({ reread: [null], updateError: prismaError("P2025") });
      await expect(service.advance(7, {})).rejects.toBeInstanceOf(NotFoundError);
      expect(repo.findById).toHaveBeenCalledTimes(2);
    });

    it("row present -> InvalidStatusTransitionError from the re-read status", async () => {
      const { service } = setup({
        reread: [row({ status: "IN_PROGRESS" })],
        updateError: prismaError("P2025"),
      });
      const error = await service.advance(7, {}).catch((e) => e);
      expect(error).toBeInstanceOf(InvalidStatusTransitionError);
      expect(error).toMatchObject({ from: "IN_PROGRESS", to: "IN_PROGRESS" });
    });
  });

  it("propagates other Prisma errors without re-reading", async () => {
    const error = prismaError("P2002");
    const { repo, service } = setup({ updateError: error });
    await expect(service.advance(7, {})).rejects.toBe(error);
    expect(repo.findById).toHaveBeenCalledTimes(1);
  });

  it("propagates non-Prisma errors", async () => {
    const error = new Error("boom");
    const { service } = setup({ updateError: error });
    await expect(service.advance(7, {})).rejects.toBe(error);
  });
});

describe("JobsRepository.updateStatus", () => {
  it("updates where id AND the expected status AND not soft-deleted, with relations included", async () => {
    const update = vi.fn(async () => row());
    const repository = new JobsRepository({ sprayJob: { update } } as never);
    await repository.updateStatus(7, "PLANNED", { status: "IN_PROGRESS", windMph: 3 });
    expect(update).toHaveBeenCalledWith({
      where: { id: 7, status: "PLANNED", deletedAt: null },
      data: { status: "IN_PROGRESS", windMph: 3 },
      include: { crop: true, droneModel: true },
    });
  });
});
