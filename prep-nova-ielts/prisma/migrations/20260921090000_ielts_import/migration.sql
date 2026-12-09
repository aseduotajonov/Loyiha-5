ALTER TABLE "Test" ADD COLUMN "authoring" JSONB;
ALTER TABLE "TestSection" ADD COLUMN "questionGroups" JSONB;
ALTER TABLE "Question" ADD COLUMN "scoring" JSONB;
ALTER TABLE "ListeningAudio" ADD COLUMN "startSec" DOUBLE PRECISION DEFAULT 0;
ALTER TABLE "ListeningAudio" ADD COLUMN "endSec" DOUBLE PRECISION;
CREATE TABLE "ImportJob" (
  "id" TEXT NOT NULL, "ownerId" TEXT NOT NULL, "filename" TEXT NOT NULL,
  "hash" TEXT NOT NULL, "pdf" BYTEA NOT NULL, "answerPdf" BYTEA,
  "status" TEXT NOT NULL DEFAULT 'queued', "page" INTEGER NOT NULL DEFAULT 0,
  "pageCount" INTEGER NOT NULL DEFAULT 0, "progress" INTEGER NOT NULL DEFAULT 0,
  "document" JSONB, "error" TEXT, "testId" TEXT, "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ImportJob_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ImportJob_ownerId_hash_key" ON "ImportJob"("ownerId", "hash");
CREATE INDEX "ImportJob_ownerId_updatedAt_idx" ON "ImportJob"("ownerId", "updatedAt");
