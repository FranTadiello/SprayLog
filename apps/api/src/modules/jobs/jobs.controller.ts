import { createJobSchema, listJobsQuerySchema } from "@spraylog/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { JobsService } from "./jobs.service.js";

export class JobsController {
  constructor(private readonly service: JobsService) {}

  list = async (req: FastifyRequest, reply: FastifyReply) => {
    const query = listJobsQuerySchema.parse(req.query);
    return reply.code(200).send(await this.service.list(query));
  };

  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const input = createJobSchema.parse(req.body ?? {});
    return reply.code(201).send(await this.service.create(input));
  };
}
