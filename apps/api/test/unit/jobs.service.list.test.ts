import { listJobsQuerySchema } from "@spraylog/shared";
import { ZodError } from "zod";
import { describe, expect, it, vi } from "vitest";
import { JobsController } from "../../src/modules/jobs/jobs.controller.js";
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

function setup(rows: unknown[] = [], error?: Error) {
  const repo = {
    findAll: vi.fn(async () => {
      if (error) throw error;
      return rows;
    }),
  };
  return { repo, service: new JobsService(repo as unknown as JobsRepository) };
}

describe("JobsService.list", () => {
  it("passes the status to findAll", async () => {
    const { repo, service } = setup();
    await service.list({ status: "COMPLETED" });
    expect(repo.findAll).toHaveBeenCalledTimes(1);
    expect(repo.findAll).toHaveBeenCalledWith("COMPLETED");
  });

  it("passes undefined when no status is given", async () => {
    const { repo, service } = setup();
    await service.list({});
    expect(repo.findAll).toHaveBeenCalledWith(undefined);
  });

  it("returns [] when the repository is empty", async () => {
    const { service } = setup([]);
    expect(await service.list({})).toEqual([]);
  });

  it("maps every row to the DTO shape", async () => {
    const { service } = setup([row(1), row(2, { windMph: null })]);
    const jobs = await service.list({});
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toEqual({
      id: 1,
      fieldName: "Field 1",
      crop: "Corn",
      productName: "Glyphosate",
      pilotName: "Jane Doe",
      droneModel: { code: "T50", name: "Agras T50", tankGal: 10.5 },
      applicationRate: 2.5,
      areaAcres: 100,
      scheduledDate: "2026-12-22",
      windMph: 12,
      status: "PLANNED",
      totalGal: 250,
      tankLoads: 24,
      highWind: true,
      canComplete: true,
      alert: "High wind, drift risk",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-02T10:00:00.000Z",
    });
    expect(jobs[1]).toMatchObject({ windMph: null, highWind: false, canComplete: false, alert: null });
  });

  it("preserves the repository order", async () => {
    const { service } = setup([row(5), row(9), row(2)]);
    expect((await service.list({})).map((j) => j.id)).toEqual([5, 9, 2]);
  });

  it("propagates repository errors", async () => {
    const boom = new Error("db down");
    const { service } = setup([], boom);
    await expect(service.list({})).rejects.toBe(boom);
  });
});

describe("JobsController.list query parsing", () => {
  const reply = () => {
    const r = { code: vi.fn(), send: vi.fn() };
    r.code.mockReturnValue(r);
    r.send.mockImplementation(async (b: unknown) => b);
    return r;
  };
  const make = () => {
    const service = { list: vi.fn(async () => []) };
    return { service, controller: new JobsController(service as unknown as JobsService) };
  };

  it("parses a valid status and forwards it to the service", async () => {
    const { service, controller } = make();
    const r = reply();
    await controller.list({ query: { status: "IN_PROGRESS" } } as never, r as never);
    expect(service.list).toHaveBeenCalledWith({ status: "IN_PROGRESS" });
    expect(r.code).toHaveBeenCalledWith(200);
  });

  it("rejects an invalid status with a ZodError and never calls the service", async () => {
    const { service, controller } = make();
    await expect(controller.list({ query: { status: "DONE" } } as never, reply() as never)).rejects.toBeInstanceOf(
      ZodError,
    );
    expect(service.list).not.toHaveBeenCalled();
  });

  it("schema rejects lowercase and empty status", () => {
    expect(listJobsQuerySchema.safeParse({ status: "planned" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({ status: "" }).success).toBe(false);
    expect(listJobsQuerySchema.safeParse({}).success).toBe(true);
  });
});
