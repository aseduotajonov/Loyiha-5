import { boundedBody } from "@/lib/ielts/request-body";
import { NextResponse } from "next/server";
import { z } from "zod";
import { importAdmin } from "@/lib/ielts/admin-auth";
import { documentSchema } from "@/lib/ielts/model";
import { AuthoringError, saveAuthoring } from "@/lib/ielts/service";
const schema = z.object({
  document: documentSchema,
  testId: z.string().optional(),
  updatedAt: z.string().optional(),
  status: z.enum(["DRAFT", "READY", "PUBLISHED"]),
});
export async function POST(request: Request) {
  const adminId = await importAdmin(request);
  if (!adminId)
    return NextResponse.json(
      { error: "Admin access and trusted origin required." },
      { status: 403 },
    );
  let text: string;
  try {
    text = new TextDecoder().decode(await boundedBody(request, 8_000_000));
  } catch {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }
  if (text.length > 8_000_000)
    return NextResponse.json({ error: "Test is too large." }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Invalid test structure.", issues: parsed.error.issues },
      { status: 400 },
    );
  try {
    return NextResponse.json(await saveAuthoring({ ...parsed.data, adminId }));
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof AuthoringError
            ? error.message
            : "Unable to save. Reload if another editor changed this test.",
      },
      { status: 409 },
    );
  }
}
