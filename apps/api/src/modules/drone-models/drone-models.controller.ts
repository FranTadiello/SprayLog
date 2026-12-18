import type { FastifyReply, FastifyRequest } from "fastify";
import type { DroneModelsService } from "./drone-models.service.js";

export class DroneModelsController {
  constructor(private readonly service: DroneModelsService) {}

  list = async (_req: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send(await this.service.list());
  };
}
