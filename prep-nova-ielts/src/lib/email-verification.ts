import {
  isEmailConfigured,
  sendVerificationEmail,
  sendWelcomeEmail,
} from "@/lib/email";
import { createResetToken, hashResetToken } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { getAppUrl } from "@/lib/stripe";

const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * New password accounts must confirm their email whenever email delivery is set up.
 * Set REQUIRE_EMAIL_VERIFICATION=false to turn the requirement off explicitly.
 */
export function isEmailVerificationRequired() {
  return (
    process.env.REQUIRE_EMAIL_VERIFICATION !== "false" && isEmailConfigured()
  );
}

function identifierFor(email: string) {
  return `email-verify:${email.toLowerCase()}`;
}

export async function sendAccountVerification(user: {
  email: string;
  name: string | null;
}) {
  const identifier = identifierFor(user.email);
  const { rawToken, hashedToken } = createResetToken();

  await prisma.$transaction([
    prisma.verificationToken.deleteMany({ where: { identifier } }),
    prisma.verificationToken.create({
      data: {
        identifier,
        token: hashedToken,
        expires: new Date(Date.now() + VERIFICATION_TTL_MS),
      },
    }),
  ]);

  const params = new URLSearchParams({ email: user.email, token: rawToken });
  const verifyUrl = `${getAppUrl()}/verify-email?${params.toString()}`;

  try {
    await sendVerificationEmail({
      email: user.email,
      name: user.name,
      verifyUrl,
    });
  } catch (error) {
    // Local dev: Resend's test sender only delivers to the account owner, so keep
    // the token and print the link instead of leaving the account stuck.
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[dev] Verification email not delivered (${
          error instanceof Error ? error.message.slice(0, 120) : "unknown"
        }). Open this link to confirm ${user.email}:\n${verifyUrl}`,
      );
      return;
    }
    await prisma.verificationToken.deleteMany({ where: { identifier } });
    throw error;
  }
}

export type VerifyEmailResult = "verified" | "invalid";

/**
 * The token is checked before anything about the account is revealed, so this
 * endpoint cannot be used to learn whether an email is registered.
 */
export async function confirmEmailToken(
  email: string,
  rawToken: string,
): Promise<VerifyEmailResult> {
  const normalized = email.trim().toLowerCase();
  const identifier = identifierFor(normalized);
  const token = hashResetToken(rawToken);

  const record = await prisma.verificationToken.findUnique({
    where: { identifier_token: { identifier, token } },
  });
  if (!record || record.expires < new Date()) return "invalid";

  const user = await prisma.user.findUnique({
    where: { email: normalized },
    select: { id: true, name: true, emailVerified: true },
  });
  if (!user) return "invalid";

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: new Date() },
    }),
    prisma.verificationToken.deleteMany({ where: { identifier } }),
  ]);

  if (isEmailConfigured()) {
    sendWelcomeEmail({
      email: normalized,
      name: user.name,
      appUrl: getAppUrl(),
    }).catch((error) => console.error("Welcome email failed", error));
  }

  return "verified";
}
