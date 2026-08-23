import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { compare } from "bcryptjs";
import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { getAuthSecret } from "@/lib/auth-secret";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";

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
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email.toLowerCase() },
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
  ],
  callbacks: {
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
            profile: {
              select: {
                onboardingCompleted: true,
              },
            },
          },
        });

        if (dbUser?.status === "ACTIVE") {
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
