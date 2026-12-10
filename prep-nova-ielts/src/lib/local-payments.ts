import {
  PaymentStatus,
  Prisma,
  SubscriptionSource,
  SubscriptionStatus,
} from "@prisma/client";
import type { PlanSlug } from "@/constants/billing";
import { prisma } from "@/lib/prisma";
import {
  getPublicSiteConfiguration,
  isPaidCheckoutAvailable,
} from "@/lib/public-site";
import {
  BillingConfigurationError,
  getAppUrl,
  isStripeConfigured,
} from "@/lib/stripe";

/**
 * Uzbek payment providers (Payme, Click). Unlike Stripe subscriptions these are
 * one-time payments: each successful payment grants or extends one month of access.
 */
export type LocalProvider = "payme" | "click";
export type CheckoutProvider = "stripe" | LocalProvider;

export const PREPAID_PERIOD_MONTHS = 1;

export function isPaymeConfigured() {
  return Boolean(
    process.env.PAYME_MERCHANT_ID?.trim() &&
    process.env.PAYME_SECRET_KEY?.trim(),
  );
}

export function isClickConfigured() {
  return Boolean(
    process.env.CLICK_SERVICE_ID?.trim() &&
    process.env.CLICK_MERCHANT_ID?.trim() &&
    process.env.CLICK_SECRET_KEY?.trim(),
  );
}

export function getCheckoutProviders(): CheckoutProvider[] {
  const providers: CheckoutProvider[] = [];
  if (isPaymeConfigured()) providers.push("payme");
  if (isClickConfigured()) providers.push("click");
  if (isStripeConfigured()) providers.push("stripe");
  // Local development keeps the original Stripe flow (which explains missing keys).
  return providers.length ? providers : ["stripe"];
}

export function isAnyPaymentProviderConfigured() {
  return isPaymeConfigured() || isClickConfigured() || isStripeConfigured();
}

/** Price in so'm: the Plan row wins, then PLAN_BASIC_PRICE_UZS / PLAN_PREMIUM_PRICE_UZS. */
export function getPlanPriceUzs(plan: {
  slug: string;
  priceUzs: number | null;
}) {
  if (plan.priceUzs && plan.priceUzs > 0) return plan.priceUzs;
  const fromEnv = Number(
    process.env[`PLAN_${plan.slug.toUpperCase()}_PRICE_UZS`],
  );
  return Number.isInteger(fromEnv) && fromEnv > 0 ? fromEnv : null;
}

export function formatUzs(amountSom: number) {
  return `${new Intl.NumberFormat("ru-RU").format(amountSom).replace(/ /g, " ")} so'm`;
}

export class LocalCheckoutError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "LocalCheckoutError";
  }
}

export async function createLocalCheckout(input: {
  userId: string;
  planSlug: Exclude<PlanSlug, "free">;
  provider: LocalProvider;
}) {
  if (!isPaidCheckoutAvailable(getPublicSiteConfiguration())) {
    throw new BillingConfigurationError(
      "Paid checkout is temporarily unavailable.",
    );
  }
  if (input.provider === "payme" && !isPaymeConfigured()) {
    throw new BillingConfigurationError("Payme is not configured.");
  }
  if (input.provider === "click" && !isClickConfigured()) {
    throw new BillingConfigurationError("Click is not configured.");
  }

  const plan = await prisma.plan.findFirst({
    where: { slug: input.planSlug, isActive: true },
  });
  const priceUzs = plan ? getPlanPriceUzs(plan) : null;
  if (!plan || !priceUzs) {
    throw new LocalCheckoutError("This plan cannot be paid in so'm yet.", 404);
  }

  const activeStripe = await prisma.subscription.findFirst({
    where: {
      userId: input.userId,
      source: SubscriptionSource.STRIPE,
      status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
    },
    select: { id: true },
  });
  if (activeStripe) {
    throw new LocalCheckoutError(
      "This account already has a card subscription. Manage it from Billing.",
      409,
    );
  }

  // Older unpaid orders are closed so a provider can only complete the newest one.
  await prisma.payment.updateMany({
    where: {
      userId: input.userId,
      provider: input.provider,
      status: PaymentStatus.PENDING,
      transactions: { none: { state: { in: [1, 2] } } },
    },
    data: {
      status: PaymentStatus.FAILED,
      failureMessage: "Superseded by a newer checkout.",
    },
  });

  const payment = await prisma.payment.create({
    data: {
      userId: input.userId,
      planId: plan.id,
      amountCents: priceUzs * 100,
      currency: "UZS",
      status: PaymentStatus.PENDING,
      provider: input.provider,
      metadata: { planSlug: plan.slug, months: PREPAID_PERIOD_MONTHS },
    },
  });

  const returnUrl = `${getAppUrl()}/billing?checkout=pending&provider=${input.provider}`;
  const url =
    input.provider === "payme"
      ? buildPaymeCheckoutUrl(payment.id, payment.amountCents, returnUrl)
      : buildClickCheckoutUrl(payment.id, priceUzs, returnUrl);

  return { url, paymentId: payment.id };
}

function buildPaymeCheckoutUrl(
  orderId: string,
  amountTiyin: number,
  returnUrl: string,
) {
  const base =
    process.env.PAYME_TEST_MODE === "true"
      ? "https://checkout.test.paycom.uz"
      : "https://checkout.paycom.uz";
  const params = [
    `m=${process.env.PAYME_MERCHANT_ID}`,
    `ac.order_id=${orderId}`,
    `a=${amountTiyin}`,
    `c=${returnUrl}`,
    "l=uz",
  ].join(";");
  return `${base}/${Buffer.from(params).toString("base64")}`;
}

function buildClickCheckoutUrl(
  orderId: string,
  amountSom: number,
  returnUrl: string,
) {
  const params = new URLSearchParams({
    service_id: process.env.CLICK_SERVICE_ID ?? "",
    merchant_id: process.env.CLICK_MERCHANT_ID ?? "",
    amount: amountSom.toFixed(2),
    transaction_param: orderId,
    return_url: returnUrl,
  });
  if (process.env.CLICK_MERCHANT_USER_ID) {
    params.set("merchant_user_id", process.env.CLICK_MERCHANT_USER_ID);
  }
  return `https://my.click.uz/services/pay?${params.toString()}`;
}

function addMonths(date: Date, months: number) {
  const next = new Date(date);
  next.setUTCMonth(next.getUTCMonth() + months);
  return next;
}

/**
 * Marks the payment paid and grants (or extends) a prepaid subscription period.
 * Idempotent: calling it again for a paid payment changes nothing.
 */
export async function grantPaidPeriod(
  tx: Prisma.TransactionClient,
  paymentId: string,
) {
  const payment = await tx.payment.findUnique({ where: { id: paymentId } });
  if (!payment || payment.status === PaymentStatus.PAID) return;
  if (!payment.planId) throw new Error(`Payment ${paymentId} has no plan.`);

  const now = new Date();
  const current = await tx.subscription.findFirst({
    where: {
      userId: payment.userId,
      planId: payment.planId,
      source: SubscriptionSource.PREPAID,
      status: SubscriptionStatus.ACTIVE,
      currentPeriodEnd: { gt: now },
    },
    orderBy: { currentPeriodEnd: "desc" },
  });

  const subscription = current
    ? await tx.subscription.update({
        where: { id: current.id },
        data: {
          currentPeriodEnd: addMonths(
            current.currentPeriodEnd ?? now,
            PREPAID_PERIOD_MONTHS,
          ),
        },
      })
    : await tx.subscription.create({
        data: {
          userId: payment.userId,
          planId: payment.planId,
          status: SubscriptionStatus.ACTIVE,
          source: SubscriptionSource.PREPAID,
          provider: payment.provider,
          currentPeriodStart: now,
          currentPeriodEnd: addMonths(now, PREPAID_PERIOD_MONTHS),
          cancelAtPeriodEnd: true,
        },
      });

  await tx.payment.update({
    where: { id: payment.id },
    data: {
      status: PaymentStatus.PAID,
      paidAt: now,
      subscriptionId: subscription.id,
    },
  });

  await tx.notification.create({
    data: {
      userId: payment.userId,
      title: "Payment received",
      message: `Your payment was confirmed. Access is active until ${subscription.currentPeriodEnd?.toISOString().slice(0, 10)}.`,
    },
  });
}

/** Reverses a paid payment (provider refund): removes the month it granted. */
export async function revokePaidPeriod(
  tx: Prisma.TransactionClient,
  paymentId: string,
) {
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    include: { subscription: true },
  });
  if (!payment || payment.status !== PaymentStatus.PAID) return;

  await tx.payment.update({
    where: { id: payment.id },
    data: { status: PaymentStatus.REFUNDED, refundedAt: new Date() },
  });

  const subscription = payment.subscription;
  if (!subscription?.currentPeriodEnd) return;
  const reducedEnd = addMonths(
    subscription.currentPeriodEnd,
    -PREPAID_PERIOD_MONTHS,
  );
  const now = new Date();
  await tx.subscription.update({
    where: { id: subscription.id },
    data:
      reducedEnd <= now
        ? {
            currentPeriodEnd: now,
            status: SubscriptionStatus.CANCELED,
            endedAt: now,
          }
        : { currentPeriodEnd: reducedEnd },
  });
}
