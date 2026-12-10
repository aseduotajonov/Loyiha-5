-- Shared, database-backed rate limiting for auth, AI and billing endpoints.
CREATE TABLE "RateLimitBucket" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RateLimitBucket_pkey" PRIMARY KEY ("key")
);

CREATE INDEX "RateLimitBucket_resetAt_idx" ON "RateLimitBucket"("resetAt");

-- Email verification becomes mandatory for new password accounts. Accounts that
-- existed before this release keep working without a verification step.
UPDATE "User" SET "emailVerified" = "createdAt" WHERE "emailVerified" IS NULL;
