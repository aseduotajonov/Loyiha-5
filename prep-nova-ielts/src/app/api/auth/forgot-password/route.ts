import { NextResponse } from "next/server";
import { isEmailConfigured, sendPasswordResetEmail } from "@/lib/email";
import { createResetToken } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/lib/stripe";
import { captchaFailed, readCaptchaToken, verifyCaptcha } from "@/lib/captcha";
import { enforceRateLimits, getClientIp, rateLimits } from "@/lib/rate-limit";
import { getSafePostAuthPath } from "@/lib/safe-redirect";
import { forgotPasswordSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  const limited = await enforceRateLimits([
    {
      key: `reset:ip:${getClientIp(request.headers)}`,
      rule: rateLimits.passwordResetPerIp,
    },
    {
      key: `reset:email:${parsed.data.email}`,
      rule: rateLimits.passwordResetPerEmail,
    },
  ]);
  if (limited) return limited;

  const captcha = await verifyCaptcha(
    readCaptchaToken(body),
    getClientIp(request.headers),
  );
  if (!captcha.ok) return captchaFailed();

  const callbackUrl = getSafePostAuthPath(
    body && typeof body === "object" && "callbackUrl" in body
      ? String(body.callbackUrl ?? "")
      : null,
    null,
  );

  if (process.env.NODE_ENV === "production" && !isEmailConfigured()) {
    return NextResponse.json(
      { error: "Password reset email is not configured. Contact support." },
      { status: 503 },
    );
  }

  const email = parsed.data.email;
  let user: { name: string | null } | null;

  try {
    user = await prisma.user.findUnique({
      where: { email },
      select: { name: true },
    });
  } catch (error) {
    console.error("Password reset lookup failed", error);
    return NextResponse.json(
      { error: "The reset request could not be processed. Try again later." },
      { status: 503 },
    );
  }

  if (user) {
    const { rawToken, hashedToken } = createResetToken();
    const identifier = `password-reset:${email}`;
    const expires = new Date(Date.now() + 60 * 60 * 1000);

    try {
      await prisma.$transaction([
        prisma.verificationToken.deleteMany({ where: { identifier } }),
        prisma.verificationToken.create({
          data: {
            identifier,
            token: hashedToken,
            expires,
          },
        }),
      ]);
    } catch (error) {
      console.error("Password reset token creation failed", error);
      return NextResponse.json(
        { error: "The reset request could not be processed. Try again later." },
        { status: 503 },
      );
    }

    if (process.env.NODE_ENV !== "production") {
      return NextResponse.json({
        ok: true,
        message: "Password reset token created.",
        resetUrl: createResetPath(email, rawToken, callbackUrl),
      });
    }

    const resetUrl = `${getAppUrl()}${createResetPath(email, rawToken, callbackUrl)}`;
    try {
      await sendPasswordResetEmail({ email, resetUrl, name: user.name });
    } catch (error) {
      await prisma.verificationToken.deleteMany({ where: { identifier } });
      console.error("Password reset email delivery failed", error);
      return NextResponse.json(
        { error: "Password reset email could not be sent. Try again later." },
        { status: 503 },
      );
    }
  }

  return NextResponse.json({
    ok: true,
    message: "If the email exists, a reset link will be sent.",
  });
}

function createResetPath(
  email: string,
  token: string,
  callbackUrl: string | null,
) {
  const params = new URLSearchParams({ email, token });
  if (callbackUrl) params.set("callbackUrl", callbackUrl);
  return `/reset-password?${params.toString()}`;
}
