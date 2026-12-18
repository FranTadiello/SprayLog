-- AlterTable
ALTER TABLE "spray_jobs" ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "spray_jobs_deletedAt_idx" ON "spray_jobs"("deletedAt");
