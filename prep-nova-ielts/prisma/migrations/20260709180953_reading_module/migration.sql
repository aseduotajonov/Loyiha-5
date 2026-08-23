-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "QuestionType" ADD VALUE 'YES_NO_NOT_GIVEN';
ALTER TYPE "QuestionType" ADD VALUE 'MATCHING_HEADINGS';
ALTER TYPE "QuestionType" ADD VALUE 'MATCHING_INFORMATION';
ALTER TYPE "QuestionType" ADD VALUE 'MATCHING_FEATURES';
ALTER TYPE "QuestionType" ADD VALUE 'MATCHING_SENTENCE_ENDINGS';
ALTER TYPE "QuestionType" ADD VALUE 'SUMMARY_COMPLETION';
ALTER TYPE "QuestionType" ADD VALUE 'FLOW_CHART_COMPLETION';

-- AlterTable
ALTER TABLE "Test" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];
