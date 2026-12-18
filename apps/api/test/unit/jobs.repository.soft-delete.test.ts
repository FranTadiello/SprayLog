import { describe, expect, it, vi } from "vitest";
import { JobsRepository } from "../../src/modules/jobs/jobs.repository.js";

/** The slice of Prisma call arguments these tests inspect. */
type CallArgs = { where?: unknown; orderBy?: unknown; include?: unknown; data?: Record<string, unknown> };

/** Fake prisma that records every sprayJob call (model, method, args). */
function fakePrisma() {
  const calls: { method: string; args: CallArgs }[] = [];
  const record = (method: string) =>
    vi.fn(async (args: CallArgs) => {
      calls.push({ method, args });
      return method === "findMany" ? [] : {};
    });
  const sprayJob = {
    findMany: record("findMany"),
    findFirst: record("findFirst"),
    findUnique: record("findUnique"),
    update: record("update"),
    create: record("create"),
    delete: record("delete"),
    deleteMany: record("deleteMany"),
    updateMany: record("updateMany"),
  };
  return { prisma: { sprayJob } as never, sprayJob, calls };
}

describe("JobsRepository applies the soft-delete filter", () => {
  it("findAll without status: where is exactly { deletedAt: null }", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).findAll();
    expect(sprayJob.findMany.mock.calls[0]![0].where).toEqual({ deletedAt: null });
  });

  it("findAll with status: where has both status and deletedAt: null", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).findAll("IN_PROGRESS");
    expect(sprayJob.findMany.mock.calls[0]![0].where).toEqual({
      status: "IN_PROGRESS",
      deletedAt: null,
    });
  });

  it("findAll keeps the ordering and relations", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).findAll();
    const args = sprayJob.findMany.mock.calls[0]![0];
    expect(args.orderBy).toEqual([{ scheduledDate: "desc" }, { id: "desc" }]);
    expect(args.include).toEqual({ crop: true, droneModel: true });
  });

  it("findById uses findFirst with { id, deletedAt: null } (not findUnique)", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).findById(5);
    expect(sprayJob.findUnique).not.toHaveBeenCalled();
    expect(sprayJob.findFirst).toHaveBeenCalledTimes(1);
    expect(sprayJob.findFirst).toHaveBeenCalledWith({
      where: { id: 5, deletedAt: null },
      include: { crop: true, droneModel: true },
    });
  });

  it("update where includes deletedAt: null", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).update(5, { fieldName: "X" } as never);
    expect(sprayJob.update).toHaveBeenCalledWith({
      where: { id: 5, deletedAt: null },
      data: { fieldName: "X" },
      include: { crop: true, droneModel: true },
    });
  });

  it("updateStatus where includes id, status and deletedAt: null", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).updateStatus(5, "PLANNED", { status: "IN_PROGRESS" });
    expect(sprayJob.update.mock.calls[0]![0].where).toEqual({
      id: 5,
      status: "PLANNED",
      deletedAt: null,
    });
  });

  it("delete calls update (never delete/deleteMany) with a Date deletedAt and an active-only where", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).delete(5);
    expect(sprayJob.delete).not.toHaveBeenCalled();
    expect(sprayJob.deleteMany).not.toHaveBeenCalled();
    const args = sprayJob.update.mock.calls[0]![0];
    expect(args.where).toEqual({ id: 5, deletedAt: null });
    expect(args.data?.deletedAt).toBeInstanceOf(Date);
  });

  it("create writes no deletedAt (new rows are active)", async () => {
    const { prisma, sprayJob } = fakePrisma();
    await new JobsRepository(prisma).create({ fieldName: "x" } as never);
    expect(sprayJob.create.mock.calls[0]![0].data).not.toHaveProperty("deletedAt");
  });
});

describe("regression guard: every sprayJob read/update/delete the repository issues filters deletedAt: null", () => {
  // Calls every public JobsRepository method that touches sprayJob. A future method that queries
  // sprayJob without the filter fails here (or, if it is not listed, the completeness check below).
  const invocations: Record<string, (r: JobsRepository) => Promise<unknown>> = {
    findAll: (r) => r.findAll(),
    "findAll(status)": (r) => r.findAll("COMPLETED"),
    findById: (r) => r.findById(1),
    update: (r) => r.update(1, {} as never),
    updateStatus: (r) => r.updateStatus(1, "PLANNED", { status: "IN_PROGRESS" }),
    delete: (r) => r.delete(1),
  };
  // Methods that legitimately do not query sprayJob by filter.
  const EXEMPT = new Set(["constructor", "create", "findCropByName", "findDroneModelByCode"]);

  it("covers every public method (add new ones to the list above)", () => {
    const methods = Object.getOwnPropertyNames(JobsRepository.prototype);
    const covered = new Set(Object.keys(invocations).map((k) => k.replace(/\(.*\)/, "")));
    const missing = methods.filter((m) => !covered.has(m) && !EXEMPT.has(m));
    expect(missing).toEqual([]);
  });

  it.each(Object.keys(invocations))("%s", async (name) => {
    const { prisma, calls } = fakePrisma();
    await invocations[name]!(new JobsRepository(prisma));
    expect(calls.length).toBeGreaterThan(0);
    for (const call of calls) {
      expect(call.args.where, `${call.method} where`).toMatchObject({ deletedAt: null });
    }
  });
});
