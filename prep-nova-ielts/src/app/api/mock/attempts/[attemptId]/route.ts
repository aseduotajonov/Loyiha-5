import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { PlanAccessError } from "@/lib/subscription";
import { saveMockAttempt } from "@/lib/mock-tests";
import { mockAttemptSchema } from "@/lib/validations/mock";

type RouteContext = {
  params: Promise<{ attemptId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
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
    const attempt = await saveMockAttempt({
      ...parsed.data,
      userId: session.user.id,
      attemptId,
    });

    return NextResponse.json({ attemptId: attempt.id });
  } catch (error) {
    if (error instanceof PlanAccessError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.status },
      );
    }

    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to save mock attempt." },
      { status: 400 },
    );
  }
}
