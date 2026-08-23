import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { onboardingSchema } from "@/lib/validations/onboarding";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = onboardingSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid onboarding data.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const examDate = parsed.data.examDate ? new Date(parsed.data.examDate) : null;

  await prisma.profile.upsert({
    where: { userId: session.user.id },
    update: {
      ...parsed.data,
      examDate,
      onboardingCompleted: true,
    },
    create: {
      userId: session.user.id,
      ...parsed.data,
      examDate,
      onboardingCompleted: true,
    },
  });

  return NextResponse.json({ ok: true });
}
