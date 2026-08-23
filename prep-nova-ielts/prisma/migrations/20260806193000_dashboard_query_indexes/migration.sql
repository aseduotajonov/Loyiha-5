-- Match the dashboard's bounded, user-owned history reads.
CREATE INDEX "Attempt_userId_updatedAt_idx" ON "Attempt"("userId", "updatedAt");

CREATE INDEX "WritingSubmission_userId_updatedAt_idx" ON "WritingSubmission"("userId", "updatedAt");

CREATE INDEX "SpeakingSubmission_userId_updatedAt_idx" ON "SpeakingSubmission"("userId", "updatedAt");
