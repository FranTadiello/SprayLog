import type { FastifyPluginAsync } from "fastify";
import { DroneModelsController } from "./drone-models.controller.js";
import { DroneModelsRepository } from "./drone-models.repository.js";
import { DroneModelsService } from "./drone-models.service.js";

const droneModelsRoutes: FastifyPluginAsync = async (app) => {
  const repository = new DroneModelsRepository(app.prisma);
  const service = new DroneModelsService(repository);
  const controller = new DroneModelsController(service);

  app.get("/", controller.list);
};

export default droneModelsRoutes;
