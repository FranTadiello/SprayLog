import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it, vi } from "vitest";
import { DroneModelsController } from "../../src/modules/drone-models/drone-models.controller.js";
import type { DroneModelsService } from "../../src/modules/drone-models/drone-models.service.js";

function fakeReply() {
  const reply = { code: vi.fn(), send: vi.fn() };
  reply.code.mockReturnValue(reply);
  reply.send.mockImplementation((payload: unknown) => payload);
  return reply;
}

describe("DroneModelsController.list", () => {
  it("replies 200 with exactly what the service returns", async () => {
    const data = [{ id: 1 }, { id: 2 }];
    const service = { list: vi.fn().mockResolvedValue(data) } as unknown as DroneModelsService;
    const reply = fakeReply();

    await new DroneModelsController(service).list({} as FastifyRequest, reply as unknown as FastifyReply);

    expect(service.list).toHaveBeenCalledTimes(1);
    expect(reply.code).toHaveBeenCalledWith(200);
    expect(reply.send).toHaveBeenCalledWith(data);
  });

  it("does not reply when the service fails and propagates the error", async () => {
    const service = { list: vi.fn().mockRejectedValue(new Error("boom")) } as unknown as DroneModelsService;
    const reply = fakeReply();

    await expect(
      new DroneModelsController(service).list({} as FastifyRequest, reply as unknown as FastifyReply),
    ).rejects.toThrow("boom");
    expect(reply.send).not.toHaveBeenCalled();
  });
});
