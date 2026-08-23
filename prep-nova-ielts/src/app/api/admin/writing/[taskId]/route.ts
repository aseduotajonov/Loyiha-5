import { ContentStatus, UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { deleteWritingTask, setWritingTaskStatus, updateWritingTask } from "@/lib/writing";
import { writingTaskSchema } from "@/lib/validations/writing";

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function PATCH(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { taskId } = await context.params;
  const body = await request.json().catch(() => null);

  if (body?.statusOnly) {
    if (!Object.values(ContentStatus).includes(body.status)) {
      return NextResponse.json({ error: "Invalid status." }, { status: 400 });
    }

    const task = await setWritingTaskStatus(taskId, body.status);
    return task
      ? NextResponse.json({ task })
      : NextResponse.json({ error: "Writing task not found." }, { status: 404 });
  }

  const parsed = writingTaskSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid writing task.", issues: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const task = await updateWritingTask(taskId, parsed.data);
  return task
    ? NextResponse.json({ task })
    : NextResponse.json({ error: "Writing task not found." }, { status: 404 });
}

export async function DELETE(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const { taskId } = await context.params;
  const deleted = await deleteWritingTask(taskId);
  return deleted
    ? NextResponse.json({ ok: true })
    : NextResponse.json({ error: "Writing task not found." }, { status: 404 });
}
