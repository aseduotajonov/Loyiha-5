import { Prisma } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { profileUpdateSchema } from "@/lib/validations/profile";

export async function PATCH(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = profileUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid profile data.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const examDate = parsed.data.examDate ? new Date(parsed.data.examDate) : null;

  try {
    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name: parsed.data.name,
        email: parsed.data.email,
        profile: {
          upsert: {
            create: {
              currentIeltsLevel: parsed.data.currentIeltsLevel,
              targetBand: parsed.data.targetBand,
              examDate,
              weakestSkill: parsed.data.weakestSkill,
              studyTimePerDay: parsed.data.studyTimePerDay,
              preferredLanguage: parsed.data.preferredLanguage,
              goal: parsed.data.goal,
              onboardingCompleted: true,
            },
            update: {
              currentIeltsLevel: parsed.data.currentIeltsLevel,
              targetBand: parsed.data.targetBand,
              examDate,
              weakestSkill: parsed.data.weakestSkill,
              studyTimePerDay: parsed.data.studyTimePerDay,
              preferredLanguage: parsed.data.preferredLanguage,
              goal: parsed.data.goal,
              onboardingCompleted: true,
            },
          },
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
      },
    });

    return NextResponse.json({ user });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "That email is already in use." }, { status: 409 });
    }

    return NextResponse.json({ error: "Unable to update profile." }, { status: 500 });
  }
}
