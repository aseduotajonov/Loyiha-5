import { NextRequest, NextResponse } from "next/server";

const authCookies = [
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
  "next-auth.callback-url",
  "__Secure-next-auth.callback-url",
  "next-auth.csrf-token",
  "__Host-next-auth.csrf-token",
];

export function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const response = NextResponse.redirect(new URL("/login", request.url));

  for (const name of authCookies) {
    response.cookies.set(name, "", {
      expires: new Date(0),
      path: "/",
    });
  }

  return response;
}
