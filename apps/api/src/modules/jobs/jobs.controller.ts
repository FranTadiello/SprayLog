import { createJobSchema } from "@spraylog/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { JobsService } from "./jobs.service.js";

export class JobsController {
  constructor(private readonly service: JobsService) {}

  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const input = createJobSchema.parse(req.body ?? {});
    return reply.code(201).send(await this.service.create(input));
  };
}
