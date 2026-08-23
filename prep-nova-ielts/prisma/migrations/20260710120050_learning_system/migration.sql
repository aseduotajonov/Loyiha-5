-- CreateEnum
CREATE TYPE "StudyTaskType" AS ENUM ('PRACTICE', 'VOCABULARY', 'WRITING', 'SPEAKING', 'MOCK_TEST', 'REVIEW');

-- CreateEnum
CREATE TYPE "MistakeSource" AS ENUM ('LISTENING', 'READING', 'WRITING', 'SPEAKING', 'MANUAL');

-- AlterTable
ALTER TABLE "DailyTask" ADD COLUMN     "actionUrl" TEXT,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "taskType" "StudyTaskType" NOT NULL DEFAULT 'PRACTICE',
ADD COLUMN     "weekNumber" INTEGER;

-- AlterTable
ALTER TABLE "MistakeItem" ADD COLUMN     "category" TEXT,
ADD COLUMN     "correctAnswer" TEXT,
ADD COLUMN     "explanation" TEXT,
ADD COLUMN     "fingerprint" TEXT,
ADD COLUMN     "metadata" JSONB,
ADD COLUMN     "questionType" TEXT,
ADD COLUMN     "retryUrl" TEXT,
ADD COLUMN     "source" "MistakeSource" NOT NULL DEFAULT 'MANUAL',
ADD COLUMN     "sourceId" TEXT,
ADD COLUMN     "userAnswer" TEXT;

-- AlterTable
ALTER TABLE "StudyPlan" ADD COLUMN     "currentBand" DOUBLE PRECISION,
ADD COLUMN     "dailyStudyMinutes" INTEGER,
ADD COLUMN     "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "generationContext" JSONB,
ADD COLUMN     "mockTestSchedule" TEXT,
ADD COLUMN     "speakingPlan" TEXT,
ADD COLUMN     "vocabularyPlan" TEXT,
ADD COLUMN     "weakSkills" "SkillType"[] DEFAULT ARRAY[]::"SkillType"[],
ADD COLUMN     "writingPlan" TEXT;

-- AlterTable
ALTER TABLE "VocabularyItem" ADD COLUMN     "collocations" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "correctReviewCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "lastReviewedAt" TIMESTAMP(3),
ADD COLUMN     "nextReviewAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "reviewCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "synonyms" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "topic" TEXT;

-- CreateTable
CREATE TABLE "WeeklyGoal" (
    "id" TEXT NOT NULL,
    "studyPlanId" TEXT NOT NULL,
    "weekNumber" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "target" TEXT,
    "skill" "SkillType",
    "status" "TaskStatus" NOT NULL DEFAULT 'PENDING',
    "dueDate" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyGoal_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyGoal_studyPlanId_weekNumber_key" ON "WeeklyGoal"("studyPlanId", "weekNumber");

-- CreateIndex
CREATE INDEX "DailyTask_studyPlanId_dueDate_status_idx" ON "DailyTask"("studyPlanId", "dueDate", "status");

-- CreateIndex
CREATE INDEX "MistakeItem_userId_status_skill_idx" ON "MistakeItem"("userId", "status", "skill");

-- CreateIndex
CREATE UNIQUE INDEX "MistakeItem_userId_fingerprint_key" ON "MistakeItem"("userId", "fingerprint");

-- CreateIndex
CREATE INDEX "StudyPlan_userId_isActive_idx" ON "StudyPlan"("userId", "isActive");

-- CreateIndex
CREATE INDEX "VocabularyItem_userId_nextReviewAt_idx" ON "VocabularyItem"("userId", "nextReviewAt");

-- AddForeignKey
ALTER TABLE "WeeklyGoal" ADD CONSTRAINT "WeeklyGoal_studyPlanId_fkey" FOREIGN KEY ("studyPlanId") REFERENCES "StudyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;
