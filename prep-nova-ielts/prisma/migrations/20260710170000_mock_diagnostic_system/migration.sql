-- Add mock-test access and saved result-analysis fields.
ALTER TABLE "Test" ADD COLUMN "isPremium" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "TestResult" ADD COLUMN "strongAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "TestResult" ADD COLUMN "weakAreas" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "TestResult" ADD COLUMN "recommendations" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "TestResult" ADD COLUMN "reportData" JSONB;

ALTER TYPE "TestType" ADD VALUE 'DIAGNOSTIC';
