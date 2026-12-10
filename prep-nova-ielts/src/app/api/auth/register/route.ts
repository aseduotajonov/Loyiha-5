import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { captchaFailed, readCaptchaToken, verifyCaptcha } from "@/lib/captcha";
import {
  isEmailVerificationRequired,
  sendAccountVerification,
} from "@/lib/email-verification";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { enforceRateLimits, getClientIp, rateLimits } from "@/lib/rate-limit";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { registerSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid registration data.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const ip = getClientIp(request.headers);
  const limited = await enforceRateLimits([
    { key: `register:ip:${ip}`, rule: rateLimits.registerPerIp },
  ]);
  if (limited) return limited;

  const captcha = await verifyCaptcha(readCaptchaToken(body), ip);
  if (!captcha.ok) return captchaFailed();

  const verificationRequired = isEmailVerificationRequired();
  // With verification on, the response never reveals whether an email is registered.
  const pendingResponse = () =>
    NextResponse.json(
      {
        verificationRequired: true,
        message:
          "Check your inbox and confirm your email to activate the account.",
      },
      { status: 201 },
    );

  try {
    const user = await prisma.user.create({
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        passwordHash: await hashPassword(parsed.data.password),
        emailVerified: verificationRequired ? null : new Date(),
        profile: {
          create: {},
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    if (!verificationRequired) {
      return NextResponse.json(
        { user, verificationRequired: false },
        { status: 201 },
      );
    }

    try {
      await sendAccountVerification({ email: user.email, name: user.name });
    } catch (error) {
      console.error("Verification email failed after registration", error);
    }
    return pendingResponse();
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      if (!verificationRequired) {
        return NextResponse.json(
          { error: "An account already exists for this email." },
          { status: 409 },
        );
      }

      const existing = await prisma.user
        .findUnique({
          where: { email: parsed.data.email },
          select: { email: true, name: true, emailVerified: true },
        })
        .catch(() => null);
      if (existing && !existing.emailVerified) {
        await sendAccountVerification(existing).catch((sendError) =>
          console.error("Verification resend failed", sendError),
        );
      }
      return pendingResponse();
    }

    console.error("Registration failed", error);
    return NextResponse.json(
      { error: "Unable to create account." },
      { status: 500 },
    );
  }
}
