import { getToken } from "next-auth/jwt";
import { NextRequest, NextResponse } from "next/server";
import { getAuthSecret } from "@/lib/auth-secret";

type Role = "STUDENT" | "TEACHER" | "ADMIN";

const protectedPrefixes = [
  "/dashboard",
  "/onboarding",
  "/profile",
  "/progress",
  "/study-plan",
  "/vocabulary",
  "/mistakes",
  "/billing",
  "/reports",
  "/full-mock",
  "/tests",
  "/tests/diagnostic",
  "/tests/full-mock",
  "/writing",
  "/speaking",
  "/resources",
  "/articles",
  "/messages",
  "/community",
  "/help",
  "/ask-ai",
];
const protectedResourcePrefixes = ["/tests/listening", "/tests/reading"];
const roleRoutes: Record<string, Role[]> = {
  "/admin": ["ADMIN"],
  "/teacher": ["ADMIN", "TEACHER"],
};

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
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
    "/dashboard/:path*",
    "/onboarding/:path*",
    "/profile/:path*",
    "/progress/:path*",
    "/study-plan/:path*",
    "/vocabulary/:path*",
    "/mistakes/:path*",
    "/billing/:path*",
    "/reports/:path*",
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
    "/messages/:path*",
    "/community/:path*",
    "/help/:path*",
    "/ask-ai/:path*",
    "/admin",
    "/admin/:path*",
    "/teacher/:path*",
  ],
};
