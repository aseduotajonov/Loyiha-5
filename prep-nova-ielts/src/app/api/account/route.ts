import { compare } from "bcryptjs";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { limitUser } from "@/lib/rate-limit";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { getStripeClient, isStripeConfigured } from "@/lib/stripe";

const deleteSchema = z.object({
  confirmEmail: z.string().trim().toLowerCase(),
  password: z.string().max(200).optional(),
});

const cancellableStatuses = new Set(["ACTIVE", "TRIALING", "PAST_DUE"]);

/**
 * Permanently deletes the signed-in learner and every record that belongs to them
 * (attempts, submissions, notebooks, subscriptions). A minimal audit entry is kept.
 */
export async function DELETE(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const limited = await limitUser(session.user.id, "accountDelete");
  if (limited) return limited;

  const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Confirm the deletion request." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      email: true,
      role: true,
      passwordHash: true,
      subscriptions: {
        select: { id: true, status: true, provider: true, providerSubId: true },
      },
      _count: { select: { payments: true } },
    },
  });
  if (!user) {
    return NextResponse.json({ error: "Account not found." }, { status: 404 });
  }

  if (user.role === "ADMIN") {
    return NextResponse.json(
      {
        error:
          "Administrator accounts cannot be deleted here. Remove the admin role first.",
      },
      { status: 403 },
    );
  }

  if (parsed.data.confirmEmail !== user.email.toLowerCase()) {
    return NextResponse.json(
      { error: "Type your account email exactly to confirm." },
      { status: 400 },
    );
  }

  if (user.passwordHash) {
    const valid = parsed.data.password
      ? await compare(parsed.data.password, user.passwordHash)
      : false;
    if (!valid) {
      return NextResponse.json(
        { error: "The password is incorrect." },
        { status: 400 },
      );
    }
  }

  const stripeSubscriptions = user.subscriptions.filter(
    (subscription) =>
      subscription.provider === "stripe" &&
      subscription.providerSubId &&
      cancellableStatuses.has(subscription.status),
  );
  if (stripeSubscriptions.length && isStripeConfigured()) {
    try {
      const stripe = getStripeClient();
      for (const subscription of stripeSubscriptions) {
        await stripe.subscriptions.cancel(subscription.providerSubId!);
      }
    } catch (error) {
      console.error(
        "Stripe cancellation before account deletion failed",
        error,
      );
      return NextResponse.json(
        {
          error:
            "Your paid subscription could not be cancelled automatically. Cancel it from Billing, then try again.",
        },
        { status: 502 },
      );
    }
  }

  await prisma.$transaction([
    prisma.adminLog.create({
      data: {
        action: "account.self_deleted",
        entityType: "User",
        entityId: user.id,
        metadata: {
          paymentsDeleted: user._count.payments,
          subscriptionsCancelled: stripeSubscriptions.length,
          deletedAt: new Date().toISOString(),
        },
      },
    }),
    prisma.user.delete({ where: { id: user.id } }),
  ]);

  return NextResponse.json({ ok: true });
}
