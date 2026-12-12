-- AlterTable
ALTER TABLE "FullMockRun" ADD COLUMN     "listeningBand" DOUBLE PRECISION,
ADD COLUMN     "readingBand" DOUBLE PRECISION,
ADD COLUMN     "writingBand" DOUBLE PRECISION,
ADD COLUMN     "overallBand" DOUBLE PRECISION,
ADD COLUMN     "completedAt" TIMESTAMP(3);
