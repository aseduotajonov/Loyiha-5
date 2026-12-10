import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importAdmin } from "@/lib/ielts/admin-auth";

// Each response must stay below the ~4.5 MB serverless response limit.
const MAX_RANGE_BYTES = 4 * 1024 * 1024;

type ChunkRow = { size: number | null; chunk: Uint8Array | null };

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const ownerId = await importAdmin(request);
  if (!ownerId) return new Response("Forbidden", { status: 403 });
  const { id } = await context.params;
  const answerKey = new URL(request.url).searchParams.get("key") === "1";
  const range = parseRange(request.headers.get("range"));

  if (range) {
    const length = Math.min(range.end - range.start + 1, MAX_RANGE_BYTES);
    const rows = answerKey
      ? await prisma.$queryRaw<ChunkRow[]>`
          SELECT octet_length("answerPdf")::int AS "size",
                 substring("answerPdf" FROM ${range.start + 1}::int FOR ${length}::int) AS "chunk"
          FROM "ImportJob" WHERE "id" = ${id} AND "ownerId" = ${ownerId}`
      : await prisma.$queryRaw<ChunkRow[]>`
          SELECT octet_length("pdf")::int AS "size",
                 substring("pdf" FROM ${range.start + 1}::int FOR ${length}::int) AS "chunk"
          FROM "ImportJob" WHERE "id" = ${id} AND "ownerId" = ${ownerId}`;
    const row = rows[0];
    if (!row?.size || !row.chunk)
      return new Response("Not found", { status: 404 });
    if (range.start >= row.size) {
      return new Response("Range not satisfiable", {
        status: 416,
        headers: { "Content-Range": `bytes */${row.size}` },
      });
    }

    const chunk = new Uint8Array(row.chunk);
    return new NextResponse(chunk, {
      status: 206,
      headers: {
        ...baseHeaders,
        "Content-Range": `bytes ${range.start}-${range.start + chunk.length - 1}/${row.size}`,
        "Content-Length": String(chunk.length),
      },
    });
  }

  const job = await prisma.importJob.findFirst({
    where: { id, ownerId },
    select: { pdf: true, answerPdf: true },
  });
  const bytes = answerKey ? job?.answerPdf : job?.pdf;
  if (!bytes) return new Response("Not found", { status: 404 });
  return new NextResponse(new Uint8Array(bytes), { headers: baseHeaders });
}

const baseHeaders = {
  "Content-Type": "application/pdf",
  "Content-Disposition": "inline; filename=source.pdf",
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Accept-Ranges": "bytes",
};

function parseRange(value: string | null) {
  const match = value?.match(/^bytes=(\d+)-(\d*)$/);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start + MAX_RANGE_BYTES - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start)
    return null;
  return { start, end };
}
