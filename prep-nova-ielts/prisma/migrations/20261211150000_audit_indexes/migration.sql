-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AIEvaluation_userId_createdAt_idx" ON "AIEvaluation"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Attempt_userId_testId_status_idx" ON "Attempt"("userId", "testId", "status");
