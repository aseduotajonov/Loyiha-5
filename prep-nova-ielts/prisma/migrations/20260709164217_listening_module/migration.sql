-- CreateEnum
CREATE TYPE "DifficultyLevel" AS ENUM ('EASY', 'MEDIUM', 'HARD');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "QuestionType" ADD VALUE 'FORM_COMPLETION';
ALTER TYPE "QuestionType" ADD VALUE 'NOTE_COMPLETION';
ALTER TYPE "QuestionType" ADD VALUE 'TABLE_COMPLETION';
ALTER TYPE "QuestionType" ADD VALUE 'SENTENCE_COMPLETION';
ALTER TYPE "QuestionType" ADD VALUE 'MAP_LABELLING';
ALTER TYPE "QuestionType" ADD VALUE 'DIAGRAM_LABELLING';
ALTER TYPE "QuestionType" ADD VALUE 'PLAN_LABELLING';

-- AlterTable
ALTER TABLE "Question" ADD COLUMN     "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'MEDIUM';
