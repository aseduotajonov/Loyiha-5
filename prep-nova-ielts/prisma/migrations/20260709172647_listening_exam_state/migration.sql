-- AlterTable
ALTER TABLE "Attempt" ADD COLUMN     "currentQuestionIndex" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "timeRemainingSec" INTEGER;

-- AlterTable
ALTER TABLE "AttemptAnswer" ADD COLUMN     "markedForReview" BOOLEAN NOT NULL DEFAULT false;
