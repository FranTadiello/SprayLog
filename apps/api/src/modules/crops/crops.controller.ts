import type { FastifyReply, FastifyRequest } from "fastify";
import type { CropsService } from "./crops.service.js";

export class CropsController {
  constructor(private readonly service: CropsService) {}

  list = async (_req: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send(await this.service.list());
  };
}
