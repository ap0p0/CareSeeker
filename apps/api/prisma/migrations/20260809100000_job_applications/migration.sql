-- A provider's application to a job post: one row per (job, provider).
-- Applying while already applied is rejected at the application layer
-- (ALREADY_APPLIED); cancelling sets status to CANCELLED instead of
-- deleting the row, and applying again reactivates the same row, so the
-- unique constraint is on (jobId, providerId) regardless of status.

-- CreateEnum
CREATE TYPE "JobApplicationStatus" AS ENUM ('APPLIED', 'CANCELLED');

-- CreateTable
CREATE TABLE "job_applications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "jobId" UUID NOT NULL,
    "providerId" UUID NOT NULL,
    "status" "JobApplicationStatus" NOT NULL DEFAULT 'APPLIED',
    "message" TEXT NOT NULL,
    "proposedRateCents" INTEGER,
    "availableFrom" DATE,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "cancelledAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "job_applications_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "job_applications_jobId_providerId_key" ON "job_applications"("jobId", "providerId");

-- CreateIndex
CREATE INDEX "job_applications_providerId_status_idx" ON "job_applications"("providerId", "status");

-- CreateIndex
CREATE INDEX "job_applications_jobId_status_idx" ON "job_applications"("jobId", "status");

-- AddForeignKey
ALTER TABLE "job_applications"
  ADD CONSTRAINT "job_applications_jobId_fkey"
  FOREIGN KEY ("jobId") REFERENCES "jobs"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_applications"
  ADD CONSTRAINT "job_applications_providerId_fkey"
  FOREIGN KEY ("providerId") REFERENCES "users"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
