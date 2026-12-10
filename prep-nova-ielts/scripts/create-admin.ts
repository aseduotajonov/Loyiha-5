import { UserRole, UserStatus } from "@prisma/client";
import { hashPassword } from "../src/lib/password";
import { prisma } from "../src/lib/prisma";

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || "PrepNova Admin";

  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("Set ADMIN_EMAIL to a valid email address.");
  }
  if (!password || password.length < 12) {
    throw new Error("Set ADMIN_PASSWORD to at least 12 characters.");
  }

  const user = await prisma.user.upsert({
    where: { email },
    update: {
      name,
      passwordHash: await hashPassword(password),
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: new Date(),
    },
    create: {
      name,
      email,
      passwordHash: await hashPassword(password),
      role: UserRole.ADMIN,
      status: UserStatus.ACTIVE,
      emailVerified: new Date(),
      profile: { create: { onboardingCompleted: true } },
    },
  });

  console.log(`Admin account ready: ${user.email}`);
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
