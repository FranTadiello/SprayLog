import type { FastifyPluginAsync } from "fastify";
import { JobsController } from "./jobs.controller.js";
import { JobsRepository } from "./jobs.repository.js";
import { JobsService } from "./jobs.service.js";

const jobsRoutes: FastifyPluginAsync = async (app) => {
  const repository = new JobsRepository(app.prisma);
  const service = new JobsService(repository);
  const controller = new JobsController(service);

  app.get("/", controller.list);
  app.get("/:id", controller.get);
  app.post("/", controller.create);
  app.patch("/:id", controller.update);
  app.post("/:id/advance", controller.advance);
  app.delete("/:id", controller.remove);
};

export default jobsRoutes;
