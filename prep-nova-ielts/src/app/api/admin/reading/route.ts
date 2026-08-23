import { UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { createReadingTest, getAdminReadingTests } from "@/lib/reading";
import { readingTestSchema } from "@/lib/validations/reading";

export async function GET() {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const tests = await getAdminReadingTests();
  return NextResponse.json({ tests });
}

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN || !session.user.id) {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = readingTestSchema.safeParse(body);

  if (!parsed.success) {
    const capabilityIssue = parsed.error.issues.find((issue) =>
      issue.message.startsWith("Cannot publish:"),
    );
    return NextResponse.json(
      {
        error: capabilityIssue?.message ?? "Invalid reading test.",
        issues: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const test = await createReadingTest(parsed.data, session.user.id);
  return NextResponse.json({ test }, { status: 201 });
}
