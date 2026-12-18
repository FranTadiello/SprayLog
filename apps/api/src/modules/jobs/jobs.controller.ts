import { advanceJobSchema, createJobSchema, listJobsQuerySchema, updateJobSchema } from "@spraylog/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import { jobIdParamSchema } from "./jobs.schemas.js";
import type { JobsService } from "./jobs.service.js";

export class JobsController {
  constructor(private readonly service: JobsService) {}

  list = async (req: FastifyRequest, reply: FastifyReply) => {
    const query = listJobsQuerySchema.parse(req.query);
    return reply.code(200).send(await this.service.list(query));
  };

  get = async (req: FastifyRequest, reply: FastifyReply) => {
    const { id } = jobIdParamSchema.parse(req.params);
    return reply.code(200).send(await this.service.getById(id));
  };

  create = async (req: FastifyRequest, reply: FastifyReply) => {
    const input = createJobSchema.parse(req.body ?? {});
    return reply.code(201).send(await this.service.create(input));
  };

  update = async (req: FastifyRequest, reply: FastifyReply) => {
    const { id } = jobIdParamSchema.parse(req.params);
    const input = updateJobSchema.parse(req.body ?? {});
    return reply.code(200).send(await this.service.update(id, input));
  };

  advance = async (req: FastifyRequest, reply: FastifyReply) => {
    const { id } = jobIdParamSchema.parse(req.params);
    const input = advanceJobSchema.parse(req.body === undefined ? {} : req.body);
    return reply.code(200).send(await this.service.advance(id, input));
  };

  remove = async (req: FastifyRequest, reply: FastifyReply) => {
    const { id } = jobIdParamSchema.parse(req.params);
    await this.service.delete(id);
    return reply.code(204).send();
  };
}
