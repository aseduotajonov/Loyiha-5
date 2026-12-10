import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { readFullMockPlan, saveFullMockAnswers } from "@/lib/full-mock-session";
import { ListeningAttemptError } from "@/lib/listening";
import { ReadingAttemptError } from "@/lib/reading";
import { PlanAccessError, assertEntitlement } from "@/lib/subscription";
import { listeningAttemptSaveSchema } from "@/lib/validations/listening";

const requestSchema = listeningAttemptSaveSchema.extend({
  testId: z.enum(["full-mock-listening", "full-mock-reading"]),
});

/**
 * Saves (or submits) the combined Listening or Reading section of the learner's
 * full mock: answers are split across the parts' own attempts.
 */
export async function handleFullMockAttempt(request: Request, submit: boolean) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answers." }, { status: 400 });
  }

  const plan = await readFullMockPlan();
  if (!plan) {
    return NextResponse.json(
      { error: "This full mock has ended. Build a new one from the Full Mock page." },
      { status: 409 },
    );
  }

  try {
    await assertEntitlement(session.user.id, "fullMockTests");
    const skill = parsed.data.testId === "full-mock-listening" ? "LISTENING" : "READING";
    const saved = await saveFullMockAnswers({
      userId: session.user.id,
      plan,
      skill,
      timeRemainingSec: parsed.data.timeRemainingSec,
      answers: parsed.data.answers,
      submit,
    });

    if (!submit) return NextResponse.json({ attemptId: saved.attemptId });
    return NextResponse.json({
      attemptId: saved.attemptId,
      result: {
        rawScore: saved.rawScore,
        totalQuestions: saved.totalQuestions,
        bandScore: null,
        summary: null,
        resultUrl: "/full-mock",
      },
    });
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status });
    }
    if (error instanceof ListeningAttemptError || error instanceof ReadingAttemptError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
