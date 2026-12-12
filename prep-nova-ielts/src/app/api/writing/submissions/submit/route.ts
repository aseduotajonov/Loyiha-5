import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { submitWriting, WritingSubmissionError } from "@/lib/writing";
import { writingSubmitSchema } from "@/lib/validations/writing";
import { limitUser } from "@/lib/rate-limit";

export async function POST(request: Request) {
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
  const parsed = writingSubmitSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid submission." }, { status: 400 });
  }

  try {
    const result = await submitWriting({
      userId: session.user.id,
      submissionId: parsed.data.submissionId,
      writingTaskId: parsed.data.writingTaskId,
      content: parsed.data.content,
      timeSpentSec: parsed.data.timeSpentSec,
    });

    // Always show the feedback first; inside a full mock, the result page
    // offers the way back to the next section.
    const resultUrl = `/writing/submissions/${result.submission.id}`;

    return NextResponse.json({
      submissionId: result.submission.id,
      evaluationId: result.evaluation?.id ?? null,
      limitReached: result.limitReached,
      usage: result.usage,
      resultUrl,
    });
  } catch (error) {
    if (error instanceof WritingSubmissionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
