import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importAdmin } from "@/lib/ielts/admin-auth";
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ownerId = await importAdmin(request);
  if (!ownerId) return new Response("Forbidden", { status: 403 });
  const { id } = await context.params;
  const job = await prisma.importJob.findFirst({
    where: { id, ownerId },
    select: { pdf: true, answerPdf: true },
  });
  const bytes =
    new URL(request.url).searchParams.get("key") === "1"
      ? job?.answerPdf
      : job?.pdf;
  if (!bytes) return new Response("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename=source.pdf",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
