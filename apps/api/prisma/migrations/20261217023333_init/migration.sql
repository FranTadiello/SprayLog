-- CreateEnum
CREATE TYPE "JobStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'COMPLETED');

-- CreateTable
CREATE TABLE "drone_models" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tankGal" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "drone_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "crops" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "crops_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spray_jobs" (
    "id" SERIAL NOT NULL,
    "fieldName" VARCHAR(80) NOT NULL,
    "cropId" INTEGER NOT NULL,
    "productName" TEXT NOT NULL,
    "applicationRate" DOUBLE PRECISION NOT NULL,
    "areaAcres" DOUBLE PRECISION NOT NULL,
    "droneModelId" INTEGER NOT NULL,
    "pilotName" TEXT NOT NULL,
    "scheduledDate" DATE NOT NULL,
    "windMph" DOUBLE PRECISION,
    "status" "JobStatus" NOT NULL DEFAULT 'PLANNED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "spray_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "drone_models_code_key" ON "drone_models"("code");

-- CreateIndex
CREATE UNIQUE INDEX "drone_models_name_key" ON "drone_models"("name");

-- CreateIndex
CREATE UNIQUE INDEX "crops_name_key" ON "crops"("name");

-- CreateIndex
CREATE INDEX "spray_jobs_status_idx" ON "spray_jobs"("status");

-- CreateIndex
CREATE INDEX "spray_jobs_scheduledDate_idx" ON "spray_jobs"("scheduledDate");

-- AddForeignKey
ALTER TABLE "spray_jobs" ADD CONSTRAINT "spray_jobs_cropId_fkey" FOREIGN KEY ("cropId") REFERENCES "crops"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "spray_jobs" ADD CONSTRAINT "spray_jobs_droneModelId_fkey" FOREIGN KEY ("droneModelId") REFERENCES "drone_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
