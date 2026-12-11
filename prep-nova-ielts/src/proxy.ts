import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSecret } from "@/lib/auth-secret";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";

type Role = "STUDENT" | "TEACHER" | "ADMIN";

const protectedPrefixes = [
  "/dashboard",
  "/onboarding",
  "/profile",
  "/notifications",
  "/progress",
  "/study-plan",
  "/vocabulary",
  "/mistakes",
  "/billing",
  "/full-mock",
  "/tests",
  "/tests/diagnostic",
  "/tests/full-mock",
  "/writing",
  "/speaking",
  "/resources",
  "/articles",
  "/help",
  "/ask-ai",
];
const protectedResourcePrefixes = ["/tests/listening", "/tests/reading"];
const roleRoutes: Record<string, Role[]> = {
  "/admin": ["ADMIN"],
  "/teacher": ["ADMIN", "TEACHER"],
};

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
/** Server-to-server callbacks: they authenticate with their own signatures. */
const originExemptApiPrefixes = [
  "/api/stripe/webhook",
  "/api/payments/payme",
  "/api/payments/click",
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // One CSRF guard for every state-changing API call: a browser request coming
  // from another site is refused before it reaches a route handler.
  if (pathname.startsWith("/api/")) {
    if (
      !safeMethods.has(request.method) &&
      !originExemptApiPrefixes.some((prefix) =>
        isRouteOrDescendant(pathname, prefix),
      ) &&
      !hasTrustedRequestOrigin(request)
    ) {
      return NextResponse.json(
        { error: "Untrusted request origin." },
        { status: 403 },
      );
    }
    return NextResponse.next();
  }
  const token = await getToken({ req: request, secret: getAuthSecret() });
  const isProtected =
    protectedPrefixes.some((prefix) => isRouteOrDescendant(pathname, prefix)) ||
    protectedResourcePrefixes.some((prefix) =>
      pathname.startsWith(`${prefix}/`),
    ) ||
    Object.keys(roleRoutes).some((prefix) =>
      isRouteOrDescendant(pathname, prefix),
    );

  if (!isProtected) {
    return NextResponse.next();
  }

  if (!token?.sub || token.status === "BANNED") {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set(
      "callbackUrl",
      `${pathname}${request.nextUrl.search}`,
    );
    if (token?.status === "BANNED")
      loginUrl.searchParams.set("error", "AccountDisabled");
    return NextResponse.redirect(loginUrl);
  }

  if (
    token.role === "STUDENT" &&
    !token.onboardingCompleted &&
    !isRouteOrDescendant(pathname, "/onboarding")
  ) {
    const onboardingUrl = new URL("/onboarding", request.url);
    onboardingUrl.searchParams.set(
      "callbackUrl",
      `${pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(onboardingUrl);
  }

  for (const [prefix, roles] of Object.entries(roleRoutes)) {
    if (
      isRouteOrDescendant(pathname, prefix) &&
      !roles.includes(token.role as Role)
    ) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return NextResponse.next();
}

function isRouteOrDescendant(pathname: string, route: string) {
  return pathname === route || pathname.startsWith(`${route}/`);
}

export const config = {
  matcher: [
    "/api/:path*",
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/notifications/:path*",
    "/progress/:path*",
    "/study-plan/:path*",
    "/vocabulary/:path*",
    "/mistakes/:path*",
    "/billing/:path*",
    "/full-mock/:path*",
    "/tests/:path*",
    "/tests/diagnostic/:path*",
    "/tests/full-mock/:path*",
    "/tests/listening/:path*",
    "/tests/reading/:path*",
    "/writing/:path*",
    "/speaking/:path*",
    "/resources/:path*",
    "/articles/:path*",
    "/help/:path*",
    "/ask-ai/:path*",
    "/admin",
    "/admin/:path*",
    "/teacher/:path*",
  ],
};
