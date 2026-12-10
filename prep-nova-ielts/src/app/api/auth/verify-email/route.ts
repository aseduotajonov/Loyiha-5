import { NextResponse } from "next/server";
import { z } from "zod";
import { confirmEmailToken } from "@/lib/email-verification";
import { enforceRateLimits, getClientIp, rateLimits } from "@/lib/rate-limit";

const verifySchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  token: z.string().min(32).max(256),
});

export async function POST(request: Request) {
  const parsed = verifySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "The confirmation link is invalid." },
      { status: 400 },
    );
  }

  const limited = await enforceRateLimits([
    {
      key: `verify:ip:${getClientIp(request.headers)}`,
      rule: rateLimits.verificationPerIp,
    },
  ]);
  if (limited) return limited;

  try {
    const result = await confirmEmailToken(
      parsed.data.email,
      parsed.data.token,
    );
    if (result === "invalid") {
      return NextResponse.json(
        {
          error:
            "This link is invalid, expired or already used. If you already confirmed your email, just sign in.",
        },
        { status: 400 },
      );
    }
    return NextResponse.json({ ok: true, result });
  } catch (error) {
    console.error("Email verification failed", error);
    return NextResponse.json(
      { error: "The email could not be confirmed. Try again later." },
      { status: 503 },
    );
  }
}
