import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { saveWritingDraft, WritingSubmissionError } from "@/lib/writing";
import { writingDraftSchema } from "@/lib/validations/writing";

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = writingDraftSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid draft." }, { status: 400 });
  }

  try {
    const submission = await saveWritingDraft({
      userId: session.user.id,
      writingTaskId: parsed.data.writingTaskId,
      content: parsed.data.content,
      timeSpentSec: parsed.data.timeSpentSec,
    });

    return NextResponse.json({ submissionId: submission.id, wordCount: submission.wordCount });
  } catch (error) {
    if (error instanceof WritingSubmissionError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
}
