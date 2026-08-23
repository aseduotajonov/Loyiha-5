import { ContentStatus, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { deleteListeningTest, setListeningTestStatus, updateListeningTest } from "@/lib/listening";
import { QuestionCapabilityError } from "@/lib/question-capabilities";
import { listeningTestSchema } from "@/lib/validations/listening";

type RouteContext = {
  params: Promise<{ testId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { testId } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.statusOnly) {
    if (!Object.values(ContentStatus).includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    try {
      const test = await setListeningTestStatus(testId, body.status);
      return NextResponse.json({ test });
    } catch (error) {
      if (error instanceof QuestionCapabilityError) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      throw error;
    }
  }

  const parsed = listeningTestSchema.safeParse(body);

  if (!parsed.success) {
    const capabilityIssue = parsed.error.issues.find((issue) =>
      issue.message.startsWith("Cannot publish:"),
    );
    return NextResponse.json(
      {
        error: capabilityIssue?.message ?? "Invalid listening test.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const test = await updateListeningTest(testId, parsed.data);
  return NextResponse.json({ test });
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { testId } = await context.params;
  await deleteListeningTest(testId);
  return NextResponse.json({ ok: true });
}
