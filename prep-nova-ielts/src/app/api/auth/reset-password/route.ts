import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { hashPassword, hashResetToken } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { enforceRateLimits, getClientIp, rateLimits } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/validations/auth";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid reset request." },
      { status: 400 },
    );
  }

  const limited = await enforceRateLimits([
    {
      key: `reset-submit:ip:${getClientIp(request.headers)}`,
      rule: rateLimits.passwordResetPerIp,
    },
  ]);
  if (limited) return limited;

  try {
    const identifier = `password-reset:${parsed.data.email}`;
    const token = hashResetToken(parsed.data.token);
    const verificationToken = await prisma.verificationToken.findUnique({
      where: {
        identifier_token: {
          identifier,
          token,
        },
      },
    });

    if (!verificationToken || verificationToken.expires < new Date()) {
      return NextResponse.json(
        { error: "Reset token is invalid or expired." },
        { status: 400 },
      );
    }

    await prisma.$transaction([
      prisma.user.update({
        where: { email: parsed.data.email },
        data: {
          passwordHash: await hashPassword(parsed.data.password),
          // Signs out every device that was logged in with the old password.
          sessionVersion: { increment: 1 },
        },
      }),
      prisma.verificationToken.delete({
        where: {
          identifier_token: {
            identifier,
            token,
          },
        },
      }),
    ]);

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      return NextResponse.json(
        { error: "Reset token is invalid or expired." },
        { status: 400 },
      );
    }

    console.error("Password reset failed", error);
    return NextResponse.json(
      { error: "The password could not be updated. Try again later." },
      { status: 503 },
    );
  }
}
