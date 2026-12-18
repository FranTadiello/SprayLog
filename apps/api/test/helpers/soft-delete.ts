import type { PrismaClient } from "../../src/generated/prisma/client.js";

/** Rows that are not soft-deleted. `prisma.sprayJob.count()` alone includes soft-deleted rows. */
export const countActive = (prisma: PrismaClient) =>
  prisma.sprayJob.count({ where: { deletedAt: null } });

/** Every row, soft-deleted included. */
export const countAll = (prisma: PrismaClient) => prisma.sprayJob.count();

/** Raw row straight from the database (ignores soft delete). */
export const rawJob = (prisma: PrismaClient, id: number) =>
  prisma.sprayJob.findUnique({ where: { id } });

/** Asserts-friendly: the row's deletedAt, or undefined when the row does not exist. */
export async function deletedAtOf(prisma: PrismaClient, id: number): Promise<Date | null | undefined> {
  const row = await rawJob(prisma, id);
  return row ? row.deletedAt : undefined;
}
