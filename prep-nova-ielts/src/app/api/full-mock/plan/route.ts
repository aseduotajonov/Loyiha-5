import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import {
  FULL_MOCK_COOKIE_MAX_AGE,
  fullMockCookieName,
  fullMockOverviewHref,
  parseFullMockScope,
  sealFullMockPlan,
  startFullMock,
} from "@/lib/full-mock-plan";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { getSubscriptionAccess } from "@/lib/subscription";

/**
 * Form endpoint behind the Full Mock page: "start" assembles a new random mock
 * from the question bank (or re-picks an untouched one), "reset" drops the
 * current one. Every learner can take one new mock per plan cooldown.
 */
export async function POST(request: NextRequest) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Untrusted request origin." }, { status: 403 });
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return seeOther("/login?callbackUrl=/full-mock");
  }

  const form = await request.formData().catch(() => null);
  const action = form?.get("action");
  const typeField = form?.get("type");
  // "listening" / "reading" build a one-section mock; anything else the full paper.
  const scope = parseFullMockScope(typeof typeField === "string" ? typeField : null);
  const cookieName = fullMockCookieName(scope);
  const response = seeOther(fullMockOverviewHref(scope));

  if (action === "reset") {
    response.cookies.delete(cookieName);
    return response;
  }

  const access = await getSubscriptionAccess(session.user.id);
  const { plan } = await startFullMock(
    session.user.id,
    access.entitlements.fullMockEveryDays,
    scope,
  );
  // Locked until the next mock unlocks: the page explains when.
  if (!plan) return response;

  response.cookies.set(cookieName, sealFullMockPlan(plan, session.user.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: FULL_MOCK_COOKIE_MAX_AGE,
  });
  return response;
}

/**
 * Relative redirect, so the browser stays on the host it posted from (behind a
 * proxy request.url can carry an internal host name).
 */
function seeOther(path: string) {
  return new NextResponse(null, { status: 303, headers: { Location: path } });
}
