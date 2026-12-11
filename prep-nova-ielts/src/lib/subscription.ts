import {
  AttemptStatus,
  Prisma,
  SubscriptionSource,
  SubscriptionStatus,
} from "@prisma/client";
import {
  type BooleanEntitlement,
  type PlanEntitlements,
  type PlanSlug,
  isPlanSlug,
  planCatalog,
} from "@/constants/billing";
import { prisma } from "@/lib/prisma";
import { getSafeStripeHostedUrl } from "@/lib/stripe";

const activeStatuses = [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING];
const manageableStripeStatuses = [
  SubscriptionStatus.ACTIVE,
  SubscriptionStatus.TRIALING,
  SubscriptionStatus.PAST_DUE,
];

export class PlanAccessError extends Error {
  constructor(
    message: string,
    public readonly code: "PLAN_REQUIRED" | "LIMIT_REACHED",
    public readonly status = 403,
  ) {
    super(message);
    this.name = "PlanAccessError";
  }
}

export async function getSubscriptionAccess(userId: string) {
  const now = new Date();
  const [eligibleSubscriptions, freePlan] = await Promise.all([
    prisma.subscription.findMany({
      where: {
        userId,
        status: { in: activeStatuses },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
      include: { plan: true },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    }),
    prisma.plan.findUnique({ where: { slug: "free" } }),
  ]);

  // Stripe-confirmed access wins over a stale overlapping manual grant. This also makes a
  // reactivated older subscription take effect based on its latest provider update.
  const selectedSubscription =
    eligibleSubscriptions.find(
      (item) =>
        item.source === SubscriptionSource.STRIPE && isPlanSlug(item.plan.slug),
    ) ?? eligibleSubscriptions.find((item) => isPlanSlug(item.plan.slug));
  const subscription = selectedSubscription ?? null;
  const databasePlan = subscription?.plan ?? freePlan;
  const candidateSlug = databasePlan?.slug ?? "free";
  const slug: PlanSlug = isPlanSlug(candidateSlug) ? candidateSlug : "free";
  const catalogPlan = planCatalog[slug];

  return {
    subscription,
    plan: {
      id: databasePlan?.id ?? null,
      name: databasePlan?.name ?? catalogPlan.name,
      slug,
      description: databasePlan?.description ?? catalogPlan.description,
      priceCents: databasePlan?.priceCents ?? catalogPlan.priceCents,
      currency: databasePlan?.currency ?? catalogPlan.currency,
      interval: databasePlan?.interval ?? "MONTHLY",
      features: databasePlan?.features.length
        ? databasePlan.features
        : catalogPlan.features,
      stripePriceId: databasePlan?.stripePriceId ?? null,
    },
    entitlements: resolveEntitlements(slug, databasePlan?.entitlements),
    isPremium: slug === "premium",
    isPaid: slug === "basic" || slug === "premium",
  };
}

export async function getActivePlans() {
  return prisma.plan.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }],
  });
}

export async function getManageableStripeSubscription(userId: string) {
  return prisma.subscription.findFirst({
    where: {
      userId,
      source: SubscriptionSource.STRIPE,
      status: { in: manageableStripeStatuses },
    },
    include: { plan: true },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getBillingOverview(
  userId: string,
  checkoutSessionId?: string,
) {
  const safeCheckoutSessionId = normalizeCheckoutSessionId(checkoutSessionId);
  const [
    access,
    payments,
    latestSubscription,
    manageableStripeSubscription,
    paidPlans,
    user,
  ] = await Promise.all([
    getSubscriptionAccess(userId),
    prisma.payment.findMany({
      where: { userId },
      include: { plan: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.subscription.findFirst({
      where: { userId },
      include: { plan: true },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    }),
    getManageableStripeSubscription(userId),
    prisma.plan.findMany({
      where: { isActive: true, slug: { in: ["basic", "premium"] } },
      orderBy: [{ sortOrder: "asc" }],
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { stripeCustomerId: true },
    }),
  ]);

  const checkoutPayment = safeCheckoutSessionId
    ? await prisma.payment.findFirst({
        where: { userId, checkoutSessionId: safeCheckoutSessionId },
        include: { plan: true },
      })
    : null;

  return {
    access,
    payments: payments.map((payment) => ({
      ...payment,
      receiptUrl: getSafeStripeHostedUrl(payment.receiptUrl),
    })),
    latestSubscription,
    manageableStripeSubscription,
    paidPlans,
    checkoutPayment,
    canManageStripe: Boolean(user?.stripeCustomerId),
  };
}

export async function assertEntitlement(
  userId: string,
  entitlement: BooleanEntitlement,
) {
  const access = await getSubscriptionAccess(userId);
  if (!access.entitlements[entitlement]) {
    throw new PlanAccessError(
      `${planCatalog.premium.name} is required for this feature.`,
      "PLAN_REQUIRED",
    );
  }
  return access;
}

export async function getPracticeUsage(userId: string) {
  const access = await getSubscriptionAccess(userId);
  const used = await prisma.attempt.count({
    where: {
      userId,
      createdAt: { gte: startOfCurrentMonth() },
      status: {
        in: [
          AttemptStatus.IN_PROGRESS,
          AttemptStatus.SUBMITTED,
          AttemptStatus.SCORED,
        ],
      },
    },
  });
  const limit = access.entitlements.practiceTestsMonthly;

  return {
    planSlug: access.plan.slug,
    used,
    limit,
    remaining: limit === null ? null : Math.max(limit - used, 0),
  };
}

export async function assertCanStartPracticeTest(
  userId: string,
  testId: string,
  attemptId?: string,
) {
  const existing = await prisma.attempt.findFirst({
    where: {
      userId,
      testId,
      status: AttemptStatus.IN_PROGRESS,
      ...(attemptId ? { id: attemptId } : {}),
    },
    select: { id: true },
  });
  if (existing) return;

  const usage = await getPracticeUsage(userId);
  if (usage.limit !== null && usage.used >= usage.limit) {
    throw new PlanAccessError(
      `Your ${usage.planSlug} plan includes ${usage.limit} practice tests per month. Upgrade to continue.`,
      "LIMIT_REACHED",
      429,
    );
  }
  return usage;
}

export function resolveEntitlements(
  slug: PlanSlug,
  stored: Prisma.JsonValue | null | undefined,
): PlanEntitlements {
  const fallback = planCatalog[slug].entitlements;
  if (!stored || typeof stored !== "object" || Array.isArray(stored))
    return fallback;

  const value = stored as Record<string, unknown>;
  return {
    practiceTestsMonthly: nullableLimit(
      value.practiceTestsMonthly,
      fallback.practiceTestsMonthly,
    ),
    miniMocksMonthly: nullableLimit(
      value.miniMocksMonthly,
      fallback.miniMocksMonthly,
    ),
    writingAiMonthly: numericLimit(
      value.writingAiMonthly,
      fallback.writingAiMonthly,
    ),
    writingAiPerWindow: optionalLimit(
      value.writingAiPerWindow,
      fallback.writingAiPerWindow,
    ),
    fullMockEveryDays: optionalLimit(
      value.fullMockEveryDays,
      fallback.fullMockEveryDays,
    ),
    speakingAiMonthly: numericLimit(
      value.speakingAiMonthly,
      fallback.speakingAiMonthly,
    ),
    askAiDaily: numericLimit(value.askAiDaily, fallback.askAiDaily),
    basicDashboard: booleanValue(value.basicDashboard, fallback.basicDashboard),
    progressTracking: booleanValue(
      value.progressTracking,
      fallback.progressTracking,
    ),
    mistakeNotebook: booleanValue(
      value.mistakeNotebook,
      fallback.mistakeNotebook,
    ),
    vocabularyNotebook: booleanValue(
      value.vocabularyNotebook,
      fallback.vocabularyNotebook,
    ),
    fullMockTests: booleanValue(value.fullMockTests, fallback.fullMockTests),
    advancedAnalytics: booleanValue(
      value.advancedAnalytics,
      fallback.advancedAnalytics,
    ),
    aiStudyPlan: booleanValue(value.aiStudyPlan, fallback.aiStudyPlan),
    downloadableReports: booleanValue(
      value.downloadableReports,
      fallback.downloadableReports,
    ),
  };
}

export function startOfCurrentMonth() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function nullableLimit(value: unknown, fallback: number | null) {
  if (value === null) return null;
  return numericLimit(value, fallback ?? 0);
}

/** Like nullableLimit, but a key missing from stored plan data keeps the catalog value. */
function optionalLimit(value: unknown, fallback: number | null) {
  if (value === undefined) return fallback;
  return nullableLimit(value, fallback);
}

function numericLimit(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : fallback;
}

function booleanValue(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

function normalizeCheckoutSessionId(value: string | undefined) {
  const normalized = value?.trim();
  return normalized &&
    normalized.length <= 255 &&
    /^cs_[A-Za-z0-9_]+$/.test(normalized)
    ? normalized
    : null;
}
