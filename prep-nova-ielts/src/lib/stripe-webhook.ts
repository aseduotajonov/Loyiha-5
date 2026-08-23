import {
  PaymentStatus,
  Prisma,
  SubscriptionSource,
  SubscriptionStatus,
  WebhookProcessingStatus,
} from "@prisma/client";
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient, requireStripeHostedUrl } from "@/lib/stripe";

const webhookLeaseMs = 5 * 60 * 1000;

export class StripeWebhookInProgressError extends Error {
  constructor() {
    super("Stripe webhook event is already being processed.");
    this.name = "StripeWebhookInProgressError";
  }
}

export async function processStripeWebhook(event: Stripe.Event) {
  const claimedAt = new Date();
  const staleBefore = new Date(claimedAt.getTime() - webhookLeaseMs);

  try {
    await prisma.stripeWebhookEvent.create({
      data: {
        eventId: event.id,
        type: event.type,
        livemode: event.livemode,
        status: WebhookProcessingStatus.PENDING,
        updatedAt: claimedAt,
      },
    });
  } catch (error) {
    if (!isUniqueConflict(error)) throw error;
    const existing = await prisma.stripeWebhookEvent.findUnique({
      where: { eventId: event.id },
    });
    if (existing?.status === WebhookProcessingStatus.PROCESSED) return { duplicate: true };

    const claimed = await prisma.stripeWebhookEvent.updateMany({
      where: {
        eventId: event.id,
        OR: [
          { status: WebhookProcessingStatus.FAILED },
          { status: WebhookProcessingStatus.PENDING, updatedAt: { lte: staleBefore } },
        ],
      },
      data: {
        type: event.type,
        livemode: event.livemode,
        status: WebhookProcessingStatus.PENDING,
        error: null,
        updatedAt: claimedAt,
      },
    });
    if (!claimed.count) throw new StripeWebhookInProgressError();
  }

  try {
    await handleStripeEvent(event);
    const finalized = await prisma.stripeWebhookEvent.updateMany({
      where: {
        eventId: event.id,
        status: WebhookProcessingStatus.PENDING,
        updatedAt: claimedAt,
      },
      data: {
        status: WebhookProcessingStatus.PROCESSED,
        processedAt: new Date(),
        error: null,
      },
    });
    if (!finalized.count) throw new StripeWebhookInProgressError();
    return { duplicate: false };
  } catch (error) {
    await prisma.stripeWebhookEvent.updateMany({
      where: {
        eventId: event.id,
        status: WebhookProcessingStatus.PENDING,
        updatedAt: claimedAt,
      },
      data: {
        status: WebhookProcessingStatus.FAILED,
        error: error instanceof Error ? error.message.slice(0, 4000) : "Unknown webhook error",
      },
    });
    throw error;
  }
}

function isUniqueConflict(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutCompleted(event.data.object as Stripe.Checkout.Session);
      break;
    case "checkout.session.expired":
      await prisma.payment.updateMany({
        where: { checkoutSessionId: (event.data.object as Stripe.Checkout.Session).id },
        data: {
          status: PaymentStatus.FAILED,
          failureMessage: "Stripe Checkout session expired before completion.",
        },
      });
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncStripeSubscription(event.data.object as Stripe.Subscription);
      break;
    case "invoice.paid":
      await syncInvoicePayment(event.data.object as Stripe.Invoice, PaymentStatus.PAID);
      break;
    case "invoice.payment_failed":
      await syncInvoicePayment(event.data.object as Stripe.Invoice, PaymentStatus.FAILED);
      break;
    default:
      break;
  }
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
  const checkoutPayment = await prisma.payment.findUnique({
    where: { checkoutSessionId: session.id },
    include: { user: true, plan: true },
  });
  if (!checkoutPayment?.plan) {
    throw new Error(`Stripe Checkout session ${session.id} has no matching local payment.`);
  }
  if (
    session.metadata?.userId !== checkoutPayment.userId ||
    session.metadata?.planId !== checkoutPayment.planId ||
    session.client_reference_id !== checkoutPayment.userId
  ) {
    throw new Error(`Stripe Checkout session ${session.id} metadata does not match its payment.`);
  }
  const checkoutCustomerId = objectId(session.customer);
  if (
    !checkoutCustomerId ||
    (checkoutPayment.user.stripeCustomerId &&
      checkoutPayment.user.stripeCustomerId !== checkoutCustomerId)
  ) {
    throw new Error(`Stripe Checkout session ${session.id} customer does not match its user.`);
  }

  const stripeSubscription = await retrieveSubscription(session.subscription);
  const localSubscription = stripeSubscription
    ? await syncStripeSubscription(stripeSubscription)
    : null;
  const paid = session.payment_status === "paid";

  await prisma.payment.updateMany({
    where: { checkoutSessionId: session.id },
    data: {
      subscriptionId: localSubscription?.id ?? null,
      amountCents: session.amount_total ?? undefined,
      currency: session.currency?.toUpperCase(),
      status: paid ? PaymentStatus.PAID : PaymentStatus.PENDING,
      paidAt: paid ? new Date() : null,
      failureMessage: null,
    },
  });

  const couponId = session.metadata?.couponId;
  if (couponId) {
    await recordCouponRedemption(couponId, checkoutPayment.userId, session.id);
  }
}

async function recordCouponRedemption(couponId: string, userId: string, sessionId: string) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${couponId}))`;
    const [coupon, sessionRedemption, userRedemption] = await Promise.all([
      tx.coupon.findUnique({ where: { id: couponId } }),
      tx.couponRedemption.findUnique({ where: { stripeCheckoutSessionId: sessionId } }),
      tx.couponRedemption.findFirst({ where: { couponId, userId } }),
    ]);
    if (sessionRedemption || userRedemption) return;
    if (
      !coupon ||
      !coupon.isActive ||
      (coupon.expiresAt && coupon.expiresAt <= new Date()) ||
      (coupon.maxRedemptions !== null && coupon.redemptionCount >= coupon.maxRedemptions)
    ) {
      console.warn("Stripe applied a coupon that is no longer redeemable locally.", {
        couponId,
        sessionId,
      });
      return;
    }

    await tx.couponRedemption.create({
      data: { couponId, userId, stripeCheckoutSessionId: sessionId },
    });
    await tx.coupon.update({
      where: { id: couponId },
      data: { redemptionCount: { increment: 1 } },
    });
  });
}

async function syncStripeSubscription(subscription: Stripe.Subscription) {
  const item = subscription.items.data[0];
  const customerId = objectId(subscription.customer);
  const plan = await findPlanForSubscription(subscription, item?.price.id);
  const user = await findUserForSubscription(subscription, customerId);
  if (!plan) throw new Error(`No PrepNova plan matches Stripe subscription ${subscription.id}.`);
  if (!user) throw new Error(`No PrepNova user matches Stripe subscription ${subscription.id}.`);

  const status = mapSubscriptionStatus(subscription.status);
  const periodStart = item?.current_period_start
    ? fromUnix(item.current_period_start)
    : fromUnix(subscription.start_date);
  const periodEnd = item?.current_period_end ? fromUnix(item.current_period_end) : null;

  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: user.id },
      data: { stripeCustomerId: customerId || undefined },
    });

    if (status === SubscriptionStatus.ACTIVE || status === SubscriptionStatus.TRIALING) {
      await tx.subscription.updateMany({
        where: {
          userId: user.id,
          providerSubId: { not: subscription.id },
          status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
        },
        data: {
          status: SubscriptionStatus.CANCELED,
          cancelAtPeriodEnd: true,
          endedAt: new Date(),
        },
      });
    }

    return tx.subscription.upsert({
      where: { providerSubId: subscription.id },
      update: {
        userId: user.id,
        planId: plan.id,
        status,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        provider: "stripe",
        providerCustomerId: customerId,
        providerPriceId: item?.price.id ?? null,
        source: SubscriptionSource.STRIPE,
        endedAt: subscription.ended_at ? fromUnix(subscription.ended_at) : null,
      },
      create: {
        userId: user.id,
        planId: plan.id,
        status,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        provider: "stripe",
        providerCustomerId: customerId,
        providerSubId: subscription.id,
        providerPriceId: item?.price.id ?? null,
        source: SubscriptionSource.STRIPE,
        endedAt: subscription.ended_at ? fromUnix(subscription.ended_at) : null,
      },
      include: { plan: true },
    });
  });
}

async function syncInvoicePayment(invoice: Stripe.Invoice, status: PaymentStatus) {
  const providerSubId = invoiceSubscriptionId(invoice);
  if (!providerSubId) return;

  const stripeSubscription = await getStripeClient().subscriptions.retrieve(providerSubId);
  const subscription = await syncStripeSubscription(stripeSubscription);
  const paidAt =
    status === PaymentStatus.PAID
      ? fromUnix(invoice.status_transitions.paid_at ?? invoice.created)
      : null;

  const existingInvoicePayment = await prisma.payment.findUnique({
    where: { providerInvoiceId: invoice.id },
  });
  const checkoutPayment = existingInvoicePayment
    ? null
    : await prisma.payment.findFirst({
        where: {
          userId: subscription.userId,
          planId: subscription.planId,
          providerInvoiceId: null,
          checkoutSessionId: { not: null },
          createdAt: { gte: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000) },
        },
        orderBy: { createdAt: "desc" },
      });
  const paymentData = {
    userId: subscription.userId,
    planId: subscription.planId,
    subscriptionId: subscription.id,
    amountCents: status === PaymentStatus.PAID ? invoice.amount_paid : invoice.amount_due,
    currency: invoice.currency.toUpperCase(),
    status,
    provider: "stripe",
    providerInvoiceId: invoice.id,
    receiptUrl: invoice.hosted_invoice_url
      ? requireStripeHostedUrl(invoice.hosted_invoice_url)
      : null,
    paidAt,
    failureMessage: status === PaymentStatus.FAILED ? "Stripe invoice payment failed." : null,
    metadata: { billingReason: invoice.billing_reason },
  };

  if (existingInvoicePayment || checkoutPayment) {
    await prisma.payment.update({
      where: { id: existingInvoicePayment?.id ?? checkoutPayment!.id },
      data: paymentData,
    });
  } else {
    await prisma.payment.create({
      data: paymentData,
    });
  }

  if (status === PaymentStatus.FAILED) {
    await prisma.notification.create({
      data: {
        userId: subscription.userId,
        type: "WARNING",
        title: "Payment needs attention",
        message:
          "Your latest subscription payment failed. Open Billing to update your payment method.",
      },
    });
  }
}

async function findPlanForSubscription(subscription: Stripe.Subscription, priceId?: string) {
  if (!priceId) return null;
  const byPrice = await prisma.plan.findUnique({ where: { stripePriceId: priceId } });
  if (byPrice) return byPrice;

  const metadataPlan = subscription.metadata.planId
    ? await prisma.plan.findUnique({ where: { id: subscription.metadata.planId } })
    : subscription.metadata.planSlug
      ? await prisma.plan.findUnique({ where: { slug: subscription.metadata.planSlug } })
      : null;
  if (!metadataPlan) return null;
  if (subscription.metadata.planSlug && subscription.metadata.planSlug !== metadataPlan.slug) {
    return null;
  }

  const environmentPriceId =
    metadataPlan.slug === "basic" || metadataPlan.slug === "premium"
      ? process.env[`STRIPE_${metadataPlan.slug.toUpperCase()}_PRICE_ID`]
      : null;
  return metadataPlan.stripePriceId === priceId || environmentPriceId === priceId
    ? metadataPlan
    : null;
}

async function findUserForSubscription(subscription: Stripe.Subscription, customerId: string) {
  if (!customerId) return null;
  const byCustomer = await prisma.user.findUnique({ where: { stripeCustomerId: customerId } });
  if (subscription.metadata.userId) {
    if (byCustomer && byCustomer.id !== subscription.metadata.userId) return null;
    const byId = await prisma.user.findUnique({ where: { id: subscription.metadata.userId } });
    if (!byId || byId.stripeCustomerId !== customerId) return null;
    return byId;
  }
  return byCustomer;
}

async function retrieveSubscription(
  value: string | Stripe.Subscription | null,
): Promise<Stripe.Subscription | null> {
  if (!value) return null;
  return typeof value === "string" ? getStripeClient().subscriptions.retrieve(value) : value;
}

function invoiceSubscriptionId(invoice: Stripe.Invoice) {
  const value = invoice.parent?.subscription_details?.subscription;
  return value ? objectId(value) : "";
}

function objectId(value: string | { id: string } | null) {
  return typeof value === "string" ? value : (value?.id ?? "");
}

function fromUnix(value: number) {
  return new Date(value * 1000);
}

function mapSubscriptionStatus(status: Stripe.Subscription.Status) {
  switch (status) {
    case "active":
      return SubscriptionStatus.ACTIVE;
    case "trialing":
      return SubscriptionStatus.TRIALING;
    case "canceled":
    case "incomplete_expired":
      return SubscriptionStatus.CANCELED;
    default:
      return SubscriptionStatus.PAST_DUE;
  }
}
