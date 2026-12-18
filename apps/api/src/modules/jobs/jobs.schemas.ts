import { z } from "zod";

// PostgreSQL INT4 upper bound (Prisma `Int`).
const MAX_JOB_ID = 2_147_483_647;

const ID_MESSAGE = `id must be a positive integer between 1 and ${MAX_JOB_ID}.`;

export const jobIdParamSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, ID_MESSAGE)
    .transform(Number)
    .refine((id) => id <= MAX_JOB_ID, ID_MESSAGE),
});
