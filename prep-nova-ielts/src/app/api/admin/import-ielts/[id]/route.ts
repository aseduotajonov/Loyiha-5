import { boundedBody } from "@/lib/ielts/request-body";
import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { importAdmin } from "@/lib/ielts/admin-auth";
import { documentSchema } from "@/lib/ielts/model";
import {
  importStorageFailureMessage,
  validationDetails,
} from "@/lib/ielts/import-errors";
type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, context: Context) {
  const ownerId = await importAdmin(request);
  if (!ownerId)
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  const { id } = await context.params;
  const job = await prisma.importJob.findFirst({
    where: { id, ownerId },
    select: {
      id: true,
      filename: true,
      status: true,
      page: true,
      pageCount: true,
      progress: true,
      document: true,
      error: true,
      revision: true,
      testId: true,
    },
  });
  return NextResponse.json(
    { job },
    { status: job ? 200 : 404, headers: { "Cache-Control": "no-store" } },
  );
}
const updateSchema = z.object({
  revision: z.number().int().min(0),
  status: z
    .enum([
      "queued",
      "extracting",
      "ocr_processing",
      "structuring",
      "awaiting_review",
      "failed",
    ])
    .optional(),
  page: z.number().int().min(0).max(200).optional(),
  progress: z.number().int().min(0).max(100).optional(),
  document: documentSchema.optional(),
  error: z.string().max(500).nullable().optional(),
});
export async function PATCH(request: Request, context: Context) {
  const ownerId = await importAdmin(request);
  if (!ownerId)
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  const { id } = await context.params;
  let text: string;
  try {
    text = new TextDecoder().decode(await boundedBody(request, 8_000_000));
  } catch {
    return NextResponse.json({ error: "Request too large." }, { status: 413 });
  }
  if (text.length > 8_000_000)
    return NextResponse.json(
      { error: "Import draft too large." },
      { status: 413 },
    );
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(raw);
  if (!parsed.success)
    return NextResponse.json(
      {
        error: `Invalid job update: ${validationDetails(parsed.error.issues)}`,
      },
      { status: 400 },
    );
  const { revision, document, ...data } = parsed.data;
  try {
    const changed = await prisma.importJob.updateMany({
      where: { id, ownerId, revision, status: { not: "completed" } },
      data: {
        ...data,
        ...(document
          ? {
              document: JSON.parse(
                JSON.stringify({ ...document, importJobId: id }),
              ),
            }
          : {}),
        revision: { increment: 1 },
      },
    });
    return NextResponse.json(
      changed.count
        ? { revision: revision + 1 }
        : { error: "Job changed in another window or is complete. Reopen it." },
      { status: changed.count ? 200 : 409 },
    );
  } catch (error) {
    console.error(
      "Import job save failed:",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: importStorageFailureMessage(error) },
      { status: 500 },
    );
  }
}
