import { PrismaPg } from "@prisma/adapter-pg";
import fp from "fastify-plugin";
import { PrismaClient } from "../generated/prisma/client.js";

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

export interface PrismaPluginOptions {
  databaseUrl: string;
}

export default fp<PrismaPluginOptions>(
  async (app, opts) => {
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: opts.databaseUrl }),
    });
    app.decorate("prisma", prisma);
    app.addHook("onClose", async () => {
      await prisma.$disconnect();
    });
  },
  { name: "prisma" },
);
