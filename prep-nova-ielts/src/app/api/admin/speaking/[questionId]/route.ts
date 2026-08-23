import { ContentStatus, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import {
  deleteSpeakingQuestion,
  setSpeakingQuestionStatus,
  updateSpeakingQuestion,
} from "@/lib/speaking";
import { speakingQuestionSchema } from "@/lib/validations/speaking";

type RouteContext = {
  params: Promise<{ questionId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { questionId } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.statusOnly) {
    if (!Object.values(ContentStatus).includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const question = await setSpeakingQuestionStatus(questionId, body.status);
    return question
      ? NextResponse.json({ question })
      : NextResponse.json({ error: "Speaking question not found." }, { status: 404 });
  }

  const parsed = speakingQuestionSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid speaking question.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const question = await updateSpeakingQuestion(questionId, parsed.data);
  return question
    ? NextResponse.json({ question })
    : NextResponse.json({ error: "Speaking question not found." }, { status: 404 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { questionId } = await context.params;
  const deleted = await deleteSpeakingQuestion(questionId);
  return deleted
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Speaking question not found." }, { status: 404 });
}
