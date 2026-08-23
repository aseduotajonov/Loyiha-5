import { SubscriptionSource, SubscriptionStatus, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { adminUserUpdateSchema } from "@/lib/validations/admin";

type RouteContext = {
  params: Promise<{
    userId: string;
  }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN || !session.user.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { userId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = adminUserUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid user update.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (
    userId === session.user.id &&
    ((data.role !== undefined && data.role !== UserRole.ADMIN) || data.status === "BANNED")
  ) {
    return NextResponse.json(
      { error: "You cannot remove your own admin access or ban your own account." },
      { status: 400 },
    );
  }

  try {
    const user = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          role: data.role,
          status: data.status,
        },
      });

      if (data.planId !== undefined) {
        const activeStripe = await tx.subscription.findFirst({
          where: {
            userId,
            source: SubscriptionSource.STRIPE,
            status: {
              in: [
                SubscriptionStatus.ACTIVE,
                SubscriptionStatus.TRIALING,
                SubscriptionStatus.PAST_DUE,
              ],
            },
          },
        });
        if (activeStripe) throw new ManualSubscriptionConflictError();

        const now = new Date();
        await tx.subscription.updateMany({
          where: {
            userId,
            source: SubscriptionSource.MANUAL,
            status: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIALING] },
          },
          data: {
            status: SubscriptionStatus.CANCELED,
            cancelAtPeriodEnd: true,
            endedAt: now,
          },
        });

        if (data.planId) {
          const plan = await tx.plan.findFirst({
            where: { id: data.planId, isActive: true, slug: { in: ["basic", "premium"] } },
          });
          if (!plan) throw new InvalidPlanError();
          await tx.subscription.create({
            data: {
              userId,
              planId: plan.id,
              status: data.subscriptionStatus ?? SubscriptionStatus.ACTIVE,
              currentPeriodStart: now,
              currentPeriodEnd: data.manualAccessDays
                ? new Date(now.getTime() + data.manualAccessDays * 24 * 60 * 60 * 1000)
                : null,
              provider: "manual",
              source: SubscriptionSource.MANUAL,
            },
          });
        }
      }

      await tx.adminLog.create({
        data: {
          adminId: session.user.id,
          action: data.planId !== undefined ? "MANUAL_ACCESS_UPDATED" : "USER_UPDATED",
          entityType: "User",
          entityId: userId,
          metadata: JSON.parse(
            JSON.stringify({
              name: data.name,
              role: data.role,
              status: data.status,
              planId: data.planId,
              subscriptionStatus: data.subscriptionStatus,
              manualAccessDays: data.manualAccessDays,
            }),
          ),
        },
      });

      return tx.user.findUniqueOrThrow({
        where: { id: userId },
        include: {
          subscriptions: {
            where: { status: { in: ["ACTIVE", "TRIALING"] } },
            include: { plan: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      });
    });

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof ManualSubscriptionConflictError) {
      return NextResponse.json(
        { error: "This user has an active Stripe subscription. Manage it through Stripe first." },
        { status: 409 },
      );
    }
    if (error instanceof InvalidPlanError) {
      return NextResponse.json({ error: "The selected plan is unavailable." }, { status: 400 });
    }
    if (isRecordNotFoundError(error)) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }
    throw error;
  }
}

class ManualSubscriptionConflictError extends Error {}
class InvalidPlanError extends Error {}

function isRecordNotFoundError(error: unknown) {
  return Boolean(
    error && typeof error === "object" && "code" in error && error.code === "P2025",
  );
}
