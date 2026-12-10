import { getServerSession } from "next-auth";
import { NextResponse, type NextRequest } from "next/server";
import { authOptions } from "@/lib/auth";
import {
  FULL_MOCK_COOKIE,
  FULL_MOCK_COOKIE_MAX_AGE,
  createFullMockPlan,
  encodeFullMockPlan,
} from "@/lib/full-mock-plan";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { PlanAccessError, assertEntitlement } from "@/lib/subscription";

/**
 * Form endpoint behind the Full Mock page: "start" assembles a new random mock
 * from the question bank, "reset" drops the current one.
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
  const response = seeOther("/full-mock");

  if (action === "reset") {
    response.cookies.delete(FULL_MOCK_COOKIE);
    return response;
  }

  try {
    await assertEntitlement(session.user.id, "fullMockTests");
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return seeOther("/pricing");
    }
    throw error;
  }

  const plan = await createFullMockPlan(session.user.id);
  response.cookies.set(FULL_MOCK_COOKIE, encodeFullMockPlan(plan), {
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
