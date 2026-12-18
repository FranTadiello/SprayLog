import type { FastifyPluginAsync } from "fastify";
import { CropsController } from "./crops.controller.js";
import { CropsRepository } from "./crops.repository.js";
import { CropsService } from "./crops.service.js";

const cropsRoutes: FastifyPluginAsync = async (app) => {
  const repository = new CropsRepository(app.prisma);
  const service = new CropsService(repository);
  const controller = new CropsController(service);

  app.get("/", controller.list);
};

export default cropsRoutes;
