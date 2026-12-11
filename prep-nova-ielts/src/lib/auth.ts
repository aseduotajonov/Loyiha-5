import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { compare } from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { getAuthSecret } from "@/lib/auth-secret";
import { isEmailVerificationRequired } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit, getClientIp, rateLimits } from "@/lib/rate-limit";
import { loginSchema } from "@/lib/validations/auth";
import { AUTH_ERRORS } from "@/constants/auth";

export function isGoogleAuthEnabled() {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
    process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export const authOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "Email and password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, req) {
        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const email = parsed.data.email.toLowerCase();
        const ip = getClientIp(req?.headers);
        const [ipLimit, emailLimit] = await Promise.all([
          consumeRateLimit(`login:ip:${ip}`, rateLimits.loginPerIp),
          consumeRateLimit(`login:email:${email}`, rateLimits.loginPerEmail),
        ]);
        if (!ipLimit.allowed || !emailLimit.allowed) {
          throw new Error(AUTH_ERRORS.tooManyAttempts);
        }

        const user = await prisma.user.findUnique({
          where: { email },
          include: { profile: true },
        });

        if (!user?.passwordHash || user.status === "BANNED") {
          return null;
        }

        const passwordValid = await compare(
          parsed.data.password,
          user.passwordHash,
        );

        if (!passwordValid) {
          return null;
        }

        if (!user.emailVerified && isEmailVerificationRequired()) {
          throw new Error(AUTH_ERRORS.emailNotVerified);
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          status: user.status,
          onboardingCompleted: Boolean(user.profile?.onboardingCompleted),
        };
      },
    }),
    ...(isGoogleAuthEnabled()
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID ?? "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
            // Google only returns verified addresses, so an existing account with the
            // same email is linked instead of failing with OAuthAccountNotLinked.
            allowDangerousEmailAccountLinking: true,
          }),
        ]
      : []),
  ],
  events: {
    async createUser({ user }) {
      await prisma.profile
        .upsert({
          where: { userId: user.id },
          update: {},
          create: { userId: user.id },
        })
        .catch((error) =>
          console.error("Profile creation for OAuth user failed", error),
        );
    },
    async signIn({ user, account }) {
      if (account?.provider !== "google" || !user.id) return;
      const existing = await prisma.user.findUnique({
        where: { id: user.id },
        select: { emailVerified: true, passwordHash: true },
      });
      if (existing && !existing.emailVerified) {
        // The Google sign-in proves ownership of the address. A password set on an
        // unconfirmed account was never proven, so it is discarded to prevent takeover.
        await prisma.user.update({
          where: { id: user.id },
          data: {
            emailVerified: new Date(),
            passwordHash: null,
            sessionVersion: { increment: 1 },
          },
        });
      }
    },
  },
  callbacks: {
    async signIn({ user }) {
      return (user as { status?: string }).status !== "BANNED";
    },
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.status = user.status;
        token.onboardingCompleted = user.onboardingCompleted;
      }

      if (token.sub) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.sub },
          select: {
            role: true,
            status: true,
            sessionVersion: true,
            profile: {
              select: {
                onboardingCompleted: true,
              },
            },
          },
        });

        // A fresh sign-in records the account's current session version; an
        // older token (from before a password change) no longer matches.
        if (user && dbUser) token.sessionVersion = dbUser.sessionVersion;
        const sessionCurrent =
          (token.sessionVersion ?? 0) === dbUser?.sessionVersion;

        if (dbUser?.status === "ACTIVE" && sessionCurrent) {
          token.role = dbUser.role;
          token.status = dbUser.status;
          token.onboardingCompleted = Boolean(
            dbUser.profile?.onboardingCompleted,
          );
        } else {
          token.sub = undefined;
          token.role = undefined;
          token.status = dbUser?.status;
          token.onboardingCompleted = false;
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.status = token.status;
        session.user.onboardingCompleted = Boolean(token.onboardingCompleted);
      }

      return session;
    },
  },
  secret: getAuthSecret(),
} satisfies NextAuthOptions;
