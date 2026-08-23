-- AlterTable
ALTER TABLE "WritingSubmission" ADD COLUMN     "timeSpentSec" INTEGER,
ADD COLUMN     "wordCount" INTEGER;

-- AlterTable
ALTER TABLE "WritingTask" ADD COLUMN     "category" TEXT,
ADD COLUMN     "difficulty" "DifficultyLevel" NOT NULL DEFAULT 'MEDIUM',
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "modelAnswer" TEXT,
ADD COLUMN     "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "topic" TEXT;
