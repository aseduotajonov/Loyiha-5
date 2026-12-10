import { SPEAKING_ENABLED, speakingComingSoonMessage } from "@/constants/speaking";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { SpeakingSubmissionError, submitSpeaking } from "@/lib/speaking";
import { speakingSubmitSchema } from "@/lib/validations/speaking";
import { limitUser } from "@/lib/rate-limit";

export async function POST(request: Request) {
  if (!SPEAKING_ENABLED) {
    return NextResponse.json({ error: speakingComingSoonMessage }, { status: 503 });
  }

  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  const limited = await limitUser(session.user.id, "ai");
  if (limited) return limited;
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = speakingSubmitSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid speaking submission." },
      { status: 400 },
    );
  }

  try {
    const result = await submitSpeaking({
      userId: session.user.id,
      speakingQuestionId: parsed.data.speakingQuestionId,
      submissionId: parsed.data.submissionId,
      audioUrl: parsed.data.audioUrl,
      transcript: parsed.data.transcript,
      durationSec: parsed.data.durationSec,
      preparationSec: parsed.data.preparationSec,
    });

    return NextResponse.json({
      submissionId: result.submission.id,
      resultUrl: `/speaking/result/${result.submission.id}`,
      criteria: result.criteria,
      provider: result.evaluation?.provider ?? null,
      limitReached: result.limitReached,
      usage: result.usage,
    });
  } catch (error) {
    if (error instanceof SpeakingSubmissionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("[speaking-submission] Unable to finalize speaking answer.", {
      errorCode: getErrorCode(error),
    });
    return NextResponse.json(
      { error: "Unable to save this speaking answer. Try again." },
      { status: 500 },
    );
  }
}

function getErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code).slice(0, 64)
    : "unknown";
}
