import { NextResponse } from "next/server";
import { captchaFailed, readCaptchaToken, verifyCaptcha } from "@/lib/captcha";
import {
  isEmailVerificationRequired,
  sendAccountVerification,
} from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import { enforceRateLimits, getClientIp, rateLimits } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/validations/auth";

const genericMessage =
  "If the account needs confirmation, a new link has been sent.";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  const ip = getClientIp(request.headers);
  const limited = await enforceRateLimits([
    { key: `verify-resend:ip:${ip}`, rule: rateLimits.verificationPerIp },
    {
      key: `verify-resend:email:${parsed.data.email}`,
      rule: rateLimits.verificationPerEmail,
    },
  ]);
  if (limited) return limited;

  const captcha = await verifyCaptcha(readCaptchaToken(body), ip);
  if (!captcha.ok) return captchaFailed();

  if (!isEmailVerificationRequired()) {
    return NextResponse.json({ ok: true, message: genericMessage });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: {
        email: true,
        name: true,
        emailVerified: true,
        passwordHash: true,
      },
    });
    if (user && !user.emailVerified && user.passwordHash) {
      await sendAccountVerification(user);
    }
  } catch (error) {
    console.error("Verification resend failed", error);
    return NextResponse.json(
      { error: "The confirmation email could not be sent. Try again later." },
      { status: 503 },
    );
  }

  return NextResponse.json({ ok: true, message: genericMessage });
}
