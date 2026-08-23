import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { submitMockAttempt } from "@/lib/mock-tests";
import { PlanAccessError } from "@/lib/subscription";
import { mockAttemptSchema } from "@/lib/validations/mock";

type RouteContext = {
  params: Promise<{ attemptId: string }>;
};

export async function POST(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const { attemptId } = await context.params;
  const body = await request.json().catch(() => null);
  const parsed = mockAttemptSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid mock attempt data." }, { status: 400 });
  }

  try {
    const result = await submitMockAttempt({
      ...parsed.data,
      userId: session.user.id,
      attemptId,
    });
    const resultBaseUrl =
      result.testType === "DIAGNOSTIC"
        ? `/tests/diagnostic/${parsed.data.testId}/result`
        : `/full-mock/${parsed.data.testId}/result`;

    return NextResponse.json({
      attemptId: result.attemptId,
      resultId: result.result.id,
      resultUrl: `${resultBaseUrl}?attemptId=${result.attemptId}`,
    });
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to submit mock attempt." },
      { status: 400 },
    );
  }
}
