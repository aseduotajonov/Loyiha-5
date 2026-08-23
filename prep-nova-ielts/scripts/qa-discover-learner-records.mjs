import prismaPackage from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const { PrismaClient } = prismaPackage;
const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString:
      process.env.DATABASE_URL ??
      "postgresql://postgres:postgres@localhost:5432/prepnova_ielts?schema=public",
  }),
});

try {
  const user = await prisma.user.findUnique({
    where: { email: "student@prepnova.test" },
    select: { id: true },
  });
  if (!user) throw new Error("Demo learner not found.");

  const [tests, attempts, writingSubmissions, speakingSubmissions] = await Promise.all([
    prisma.test.findMany({
      select: { id: true, title: true, type: true },
      orderBy: { createdAt: "asc" },
    }),
    prisma.attempt.findMany({
      where: { userId: user.id },
      select: {
        id: true,
        status: true,
        test: { select: { id: true, title: true, type: true } },
        result: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    }),
    prisma.writingSubmission.findMany({
      where: { userId: user.id },
      select: { id: true, status: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
    prisma.speakingSubmission.findMany({
      where: { userId: user.id },
      select: { id: true, status: true },
      orderBy: { createdAt: "desc" },
      take: 3,
    }),
  ]);

  process.stdout.write(
    `${JSON.stringify({ tests, attempts, writingSubmissions, speakingSubmissions }, null, 2)}\n`,
  );
} finally {
  await prisma.$disconnect();
}
