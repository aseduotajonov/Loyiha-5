import type { UserRole } from "@prisma/client";
import type { BooleanEntitlement } from "@/constants/billing";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { authOptions } from "@/lib/auth";
import { getSafeInternalPath } from "@/lib/safe-redirect";
import { getSubscriptionAccess } from "@/lib/subscription";

export function canAccess(role: UserRole | undefined, allowedRoles: UserRole[]) {
  return Boolean(role && allowedRoles.includes(role));
}

export async function requireAuth(callbackUrl?: string) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    const params = new URLSearchParams();
    if (session?.user?.status === "BANNED") params.set("error", "AccountDisabled");
    const safeCallbackUrl = getSafeInternalPath(callbackUrl, null);
    if (safeCallbackUrl) params.set("callbackUrl", safeCallbackUrl);
    const query = params.toString();
    redirect(query ? `/login?${query}` : "/login");
  }

  return session;
}

export async function requireRole(allowedRoles: UserRole[]) {
  const session = await requireAuth();

  if (!canAccess(session.user.role, allowedRoles)) {
    redirect("/dashboard");
  }

  return session;
}

export async function requirePlanEntitlement(entitlement: BooleanEntitlement) {
  const session = await requireAuth();
  const access = await getSubscriptionAccess(session.user.id);
  if (!access.entitlements[entitlement]) {
    redirect(`/pricing?required=${entitlement}`);
  }
  return { session, access };
}
