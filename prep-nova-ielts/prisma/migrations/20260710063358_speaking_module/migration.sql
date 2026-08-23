-- CreateEnum
CREATE TYPE "TranscriptSource" AS ENUM ('NONE', 'MANUAL', 'OPENAI');

-- AlterTable
ALTER TABLE "SpeakingQuestion" ADD COLUMN     "cuePoints" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN     "sampleAnswer" TEXT,
ADD COLUMN     "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "title" TEXT,
ADD COLUMN     "topic" TEXT;

-- AlterTable
ALTER TABLE "SpeakingSubmission" ADD COLUMN     "durationSec" INTEGER,
ADD COLUMN     "preparationSec" INTEGER,
ADD COLUMN     "transcriptSource" "TranscriptSource" NOT NULL DEFAULT 'NONE';

-- CreateIndex
CREATE INDEX "SpeakingQuestion_part_status_idx" ON "SpeakingQuestion"("part", "status");

-- CreateIndex
CREATE INDEX "SpeakingSubmission_userId_createdAt_idx" ON "SpeakingSubmission"("userId", "createdAt");
