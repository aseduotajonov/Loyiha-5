-- Payme / Click one-time payments that grant a prepaid access period.
ALTER TYPE "SubscriptionSource" ADD VALUE 'PREPAID';

ALTER TABLE "Plan" ADD COLUMN "priceUzs" INTEGER;

CREATE TABLE "ProviderTransaction" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "state" INTEGER NOT NULL DEFAULT 1,
    "reason" INTEGER,
    "providerTime" BIGINT,
    "performTime" TIMESTAMP(3),
    "cancelTime" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderTransaction_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ProviderTransaction_seq_key" ON "ProviderTransaction"("seq");
CREATE UNIQUE INDEX "ProviderTransaction_provider_externalId_key" ON "ProviderTransaction"("provider", "externalId");
CREATE INDEX "ProviderTransaction_paymentId_idx" ON "ProviderTransaction"("paymentId");
CREATE INDEX "ProviderTransaction_provider_providerTime_idx" ON "ProviderTransaction"("provider", "providerTime");

ALTER TABLE "ProviderTransaction" ADD CONSTRAINT "ProviderTransaction_paymentId_fkey"
    FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
