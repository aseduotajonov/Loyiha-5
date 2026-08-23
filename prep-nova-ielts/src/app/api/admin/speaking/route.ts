import { UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { createSpeakingQuestion, getAdminSpeakingQuestions } from "@/lib/speaking";
import { speakingQuestionSchema } from "@/lib/validations/speaking";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const questions = await getAdminSpeakingQuestions();
  return NextResponse.json({ questions });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN || !session.user.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = speakingQuestionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid speaking question.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const question = await createSpeakingQuestion(parsed.data, session.user.id);
  return NextResponse.json({ question }, { status: 201 });
}
