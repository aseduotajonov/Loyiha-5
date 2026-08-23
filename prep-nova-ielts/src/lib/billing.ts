import { PaymentStatus, SubscriptionSource } from "@prisma/client";
import type Stripe from "stripe";
import type { PlanSlug } from "@/constants/billing";
import { prisma } from "@/lib/prisma";
import { getPublicSiteConfiguration, isPaidCheckoutAvailable } from "@/lib/public-site";
import {
  BillingConfigurationError,
  getAppUrl,
  getStripeClient,
  requireStripeHostedUrl,
} from "@/lib/stripe";
import { getManageableStripeSubscription } from "@/lib/subscription";

export class BillingRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = "BillingRequestError";
  }
}

export async function createCheckoutSession(input: {
  userId: string;
  planSlug: Exclude<PlanSlug, "free">;
  couponCode?: string;
}) {
  const publicSite = getPublicSiteConfiguration();
  if (!isPaidCheckoutAvailable(publicSite)) {
    console.error(
      `Paid checkout blocked because required public configuration is missing: ${publicSite.commerceIssues.join(", ")}`,
    );
    throw new BillingConfigurationError(
      "Paid checkout is temporarily unavailable. Please continue with the Free plan.",
    );
  }

  const [user, plan, manageableStripeSubscription] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: input.userId } }),
    prisma.plan.findFirst({ where: { slug: input.planSlug, isActive: true } }),
    getManageableStripeSubscription(input.userId),
  ]);

  if (!plan || plan.priceCents <= 0) {
    throw new BillingRequestError("The selected paid plan is unavailable.", 404);
  }
  if (plan.interval === "LIFETIME") {
    throw new BillingRequestError(
      "This plan is not available through recurring Stripe Checkout.",
      409,
    );
  }
  if (manageableStripeSubscription?.source === SubscriptionSource.STRIPE) {
    throw new BillingRequestError(
      "A Stripe subscription already exists for this account. Open Billing to manage the plan or update its payment method.",
      409,
    );
  }

  const stripe = getStripeClient();
  const priceId = plan.stripePriceId || getPriceIdFromEnvironment(input.planSlug);
  if (!priceId) {
    throw new BillingConfigurationError(
      `Stripe price is missing for ${plan.name}. Add STRIPE_${input.planSlug.toUpperCase()}_PRICE_ID and run the seed command.`,
    );
  }

  const customerId = await getOrCreateStripeCustomer(stripe, user);
  const coupon = input.couponCode ? await getCheckoutCoupon(input.couponCode, input.userId) : null;
  const metadata: Stripe.MetadataParam = {
    userId: user.id,
    planId: plan.id,
    planSlug: plan.slug,
    ...(coupon ? { couponId: coupon.id, couponCode: coupon.code } : {}),
  };
  const appUrl = getAppUrl();
  const checkoutParams: Stripe.Checkout.SessionCreateParams = {
    mode: "subscription",
    customer: customerId,
    client_reference_id: user.id,
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${appUrl}/billing?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${appUrl}/billing?checkout=canceled&plan=${input.planSlug}`,
    billing_address_collection: "auto",
    metadata,
    subscription_data: { metadata },
    ...(coupon?.stripePromotionCodeId
      ? { discounts: [{ promotion_code: coupon.stripePromotionCodeId }] }
      : { allow_promotion_codes: true }),
  };
  const session = await stripe.checkout.sessions.create(checkoutParams);
  const checkoutUrl = requireStripeHostedUrl(session.url);

  try {
    await prisma.payment.create({
      data: {
        userId: user.id,
        planId: plan.id,
        amountCents: plan.priceCents,
        currency: plan.currency,
        status: PaymentStatus.PENDING,
        provider: "stripe",
        checkoutSessionId: session.id,
        metadata: toJson({ planSlug: plan.slug, couponCode: coupon?.code ?? null }),
      },
    });
  } catch (error) {
    await stripe.checkout.sessions.expire(session.id).catch(() => {
      console.error("Unable to expire an untracked Stripe Checkout session", { sessionId: session.id });
    });
    throw error;
  }

  return { url: checkoutUrl, checkoutSessionId: session.id };
}

export async function createCustomerPortalSession(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!user.stripeCustomerId) {
    throw new BillingRequestError("No Stripe billing account exists for this user yet.", 400);
  }

  const portal = await getStripeClient().billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${getAppUrl()}/billing`,
  });
  return { url: requireStripeHostedUrl(portal.url) };
}

async function getOrCreateStripeCustomer(
  stripe: Stripe,
  user: { id: string; email: string; name: string | null; stripeCustomerId: string | null },
) {
  if (user.stripeCustomerId) return user.stripeCustomerId;

  const customer = await stripe.customers.create(
    {
      email: user.email,
      name: user.name ?? undefined,
      metadata: { userId: user.id },
    },
    { idempotencyKey: `prepnova-customer-${user.id}` },
  );
  await prisma.user.update({ where: { id: user.id }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

async function getCheckoutCoupon(code: string, userId: string) {
  const coupon = await prisma.coupon.findFirst({
    where: {
      code,
      isActive: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
  });
  if (!coupon) throw new BillingRequestError("This coupon is invalid or expired.", 400);
  if (!coupon.stripePromotionCodeId) {
    throw new BillingRequestError("This coupon is not connected to a Stripe promotion code.", 400);
  }
  if (coupon.maxRedemptions !== null && coupon.redemptionCount >= coupon.maxRedemptions) {
    throw new BillingRequestError("This coupon has reached its redemption limit.", 400);
  }
  const used = await prisma.couponRedemption.findFirst({
    where: { couponId: coupon.id, userId },
  });
  if (used)
    throw new BillingRequestError("This coupon has already been used on this account.", 400);
  return coupon;
}

function getPriceIdFromEnvironment(slug: Exclude<PlanSlug, "free">) {
  return process.env[`STRIPE_${slug.toUpperCase()}_PRICE_ID`] || null;
}

function toJson(value: unknown) {
  return JSON.parse(JSON.stringify(value));
}
