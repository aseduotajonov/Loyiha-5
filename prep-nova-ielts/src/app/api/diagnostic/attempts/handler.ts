import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import {
  DIAGNOSTIC_PATHS,
  diagnosticRunPlan,
  getDiagnosticProgress,
  getOpenDiagnosticRun,
} from "@/lib/diagnostic-plan";
import { saveFullMockAnswers } from "@/lib/full-mock-session";
import { ListeningAttemptError } from "@/lib/listening";
import { ReadingAttemptError } from "@/lib/reading";
import { listeningAttemptSaveSchema } from "@/lib/validations/listening";

const requestSchema = listeningAttemptSaveSchema.extend({
  testId: z.enum(["diagnostic-listening", "diagnostic-reading"]),
});

/**
 * Saves (or submits) the diagnostic's Listening or Reading section; the
 * answers go to the picked test's own attempt, as in a full mock.
 */
export async function handleDiagnosticAttempt(request: Request, submit: boolean) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const parsed = requestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid answers." }, { status: 400 });
  }

  const run = await getOpenDiagnosticRun(session.user.id);
  if (!run) {
    return NextResponse.json(
      { error: "This diagnostic has ended. Start a new one from the Diagnostic page." },
      { status: 409 },
    );
  }

  try {
    const saved = await saveFullMockAnswers({
      userId: session.user.id,
      plan: diagnosticRunPlan(run),
      skill: parsed.data.testId === "diagnostic-listening" ? "LISTENING" : "READING",
      timeRemainingSec: parsed.data.timeRemainingSec,
      answers: parsed.data.answers,
      submit,
    });

    if (!submit) return NextResponse.json({ attemptId: saved.attemptId });
    const progress = await getDiagnosticProgress(session.user.id, run);
    return NextResponse.json({
      attemptId: saved.attemptId,
      result: {
        rawScore: saved.rawScore,
        totalQuestions: saved.totalQuestions,
        bandScore: null,
        summary: null,
        resultUrl: progress.nextStage?.href ?? DIAGNOSTIC_PATHS.overview,
      },
    });
  } catch (error) {
    if (error instanceof ListeningAttemptError || error instanceof ReadingAttemptError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
