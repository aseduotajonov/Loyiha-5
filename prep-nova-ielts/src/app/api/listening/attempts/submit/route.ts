import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { ListeningAttemptError, submitListeningAttempt } from "@/lib/listening";
import { assertCanStartPracticeTest, PlanAccessError } from "@/lib/subscription";
import { listeningAttemptSaveSchema } from "@/lib/validations/listening";

const submitRequestSchema = listeningAttemptSaveSchema.extend({
  testId: z.string().min(1),
});

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = submitRequestSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answers." }, { status: 400 });
  }

  try {
    await assertCanStartPracticeTest(
      session.user.id,
      parsed.data.testId,
      parsed.data.attemptId ?? undefined,
    );
    const result = await submitListeningAttempt({
      userId: session.user.id,
      testId: parsed.data.testId,
      attemptId: parsed.data.attemptId,
      currentQuestionIndex: parsed.data.currentQuestionIndex,
      timeRemainingSec: parsed.data.timeRemainingSec,
      answers: parsed.data.answers,
    });

    return NextResponse.json({
      attemptId: result.attempt.id,
      result: {
        rawScore: result.rawScore,
        totalQuestions: result.totalQuestions,
        bandScore: result.result.bandScore,
        summary: result.result.summary,
        resultUrl: `/tests/listening/${parsed.data.testId}/result`,
      },
    });
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }
    if (error instanceof ListeningAttemptError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
