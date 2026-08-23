import {
  AttemptStatus,
  PaymentStatus,
  Prisma,
  SubscriptionSource,
  SubscriptionStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type AdminUserFilters = {
  search?: string;
  role?: UserRole | "ALL";
  subscription?: string;
};

export async function getAdminDashboardData() {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const now = new Date();

  const [
    totalUsers,
    activeUsers,
    premiumUsers,
    testsCompleted,
    aiChecksUsed,
    revenue,
    averageBand,
    popularAttemptGroups,
    recentAdminLogs,
    recentUsers,
    recentAttempts,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { updatedAt: { gte: since }, status: "ACTIVE" } }),
    prisma.subscription.count({
      where: {
        status: { in: ["ACTIVE", "TRIALING"] },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
        plan: { slug: "premium" },
      },
    }),
    prisma.attempt.count({
      where: { status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.SCORED] } },
    }),
    prisma.aIEvaluation.count(),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID },
      _sum: { amountCents: true },
    }),
    prisma.testResult.aggregate({
      _avg: { bandScore: true },
    }),
    prisma.attempt.groupBy({
      by: ["testId"],
      _count: { testId: true },
      orderBy: { _count: { testId: "desc" } },
      take: 5,
    }),
    prisma.adminLog.findMany({
      include: { admin: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.attempt.findMany({
      include: { user: true, test: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const tests = popularAttemptGroups.length
    ? await prisma.test.findMany({
        where: { id: { in: popularAttemptGroups.map((group) => group.testId) } },
      })
    : [];

  const mostPopularTests = popularAttemptGroups.map((group) => ({
    testId: group.testId,
    title: tests.find((test) => test.id === group.testId)?.title ?? "Unknown test",
    attempts: group._count.testId,
  }));

  return {
    stats: {
      totalUsers,
      activeUsers,
      premiumUsers,
      testsCompleted,
      aiChecksUsed,
      revenueCents: revenue._sum.amountCents ?? 0,
      averageBandScore: averageBand._avg.bandScore ?? null,
    },
    mostPopularTests,
    recentActivity: [
      ...recentAdminLogs.map((log) => ({
        id: log.id,
        label: log.action,
        detail: log.entityType
          ? `${log.entityType}${log.entityId ? ` - ${log.entityId}` : ""}`
          : "Admin action",
        createdAt: log.createdAt,
      })),
      ...recentUsers.map((user) => ({
        id: user.id,
        label: "User created",
        detail: user.email,
        createdAt: user.createdAt,
      })),
      ...recentAttempts.map((attempt) => ({
        id: attempt.id,
        label: "Test attempt",
        detail: `${attempt.user.email} - ${attempt.test.title}`,
        createdAt: attempt.createdAt,
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, 8),
  };
}

export async function getAdminUsers(filters: AdminUserFilters = {}) {
  const where: Prisma.UserWhereInput = {};
  const now = new Date();

  if (filters.search) {
    where.OR = [
      { name: { contains: filters.search, mode: "insensitive" } },
      { email: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (filters.role && filters.role !== "ALL") {
    where.role = filters.role;
  }

  if (filters.subscription && filters.subscription !== "ALL") {
    where.subscriptions = {
      some: {
        status: { in: ["ACTIVE", "TRIALING"] },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
        plan: { slug: filters.subscription },
      },
    };
  }

  const [users, plans] = await Promise.all([
    prisma.user.findMany({
      where,
      include: {
        profile: true,
        subscriptions: {
          where: {
            status: { in: ["ACTIVE", "TRIALING"] },
            OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
          },
          include: { plan: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        attempts: {
          include: {
            test: true,
            result: true,
          },
          orderBy: { startedAt: "desc" },
          take: 3,
        },
        aiEvaluations: {
          orderBy: { createdAt: "desc" },
          take: 5,
        },
        _count: {
          select: {
            attempts: true,
            aiEvaluations: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.plan.findMany({
      where: { isActive: true, slug: { in: ["basic", "premium"] } },
      orderBy: { priceCents: "asc" },
    }),
  ]);

  return { users, plans };
}

export async function logAdminAction(input: {
  adminId: string;
  action: string;
  entityType?: string;
  entityId?: string;
  metadata?: Prisma.InputJsonValue;
}) {
  return prisma.adminLog.create({
    data: {
      adminId: input.adminId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata,
    },
  });
}

export async function getAdminPayments(filters: {
  search?: string;
  status?: PaymentStatus | "ALL";
}) {
  const where: Prisma.PaymentWhereInput = {};
  if (filters.status && filters.status !== "ALL") where.status = filters.status;
  if (filters.search) {
    where.OR = [
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
      { user: { name: { contains: filters.search, mode: "insensitive" } } },
      { providerInvoiceId: { contains: filters.search, mode: "insensitive" } },
      { checkoutSessionId: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  const [payments, paid, pending, failed, refunded] = await Promise.all([
    prisma.payment.findMany({
      where,
      include: { user: true, plan: true, subscription: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.payment.aggregate({
      where: { status: PaymentStatus.PAID },
      _sum: { amountCents: true },
      _count: true,
    }),
    prisma.payment.count({ where: { status: PaymentStatus.PENDING } }),
    prisma.payment.count({ where: { status: PaymentStatus.FAILED } }),
    prisma.payment.count({ where: { status: PaymentStatus.REFUNDED } }),
  ]);

  return {
    payments,
    stats: {
      revenueCents: paid._sum.amountCents ?? 0,
      paidCount: paid._count,
      pendingCount: pending,
      failedCount: failed,
      refundedCount: refunded,
    },
  };
}

export async function getAdminSubscriptions(filters: {
  search?: string;
  status?: SubscriptionStatus | "ALL";
  source?: SubscriptionSource | "ALL";
}) {
  const where: Prisma.SubscriptionWhereInput = {};
  const now = new Date();
  if (filters.status && filters.status !== "ALL") where.status = filters.status;
  if (filters.source && filters.source !== "ALL") where.source = filters.source;
  if (filters.search) {
    where.OR = [
      { user: { email: { contains: filters.search, mode: "insensitive" } } },
      { user: { name: { contains: filters.search, mode: "insensitive" } } },
      { providerSubId: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  const [subscriptions, active, trialing, pastDue, manual] = await Promise.all([
    prisma.subscription.findMany({
      where,
      include: { user: true, plan: true, _count: { select: { payments: true } } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.subscription.count({
      where: {
        status: SubscriptionStatus.ACTIVE,
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
    }),
    prisma.subscription.count({
      where: {
        status: SubscriptionStatus.TRIALING,
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
    }),
    prisma.subscription.count({ where: { status: SubscriptionStatus.PAST_DUE } }),
    prisma.subscription.count({
      where: {
        source: SubscriptionSource.MANUAL,
        status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gt: now } }],
      },
    }),
  ]);

  return { subscriptions, stats: { active, trialing, pastDue, manual } };
}
