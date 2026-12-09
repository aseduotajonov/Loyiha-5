import { boundedBody } from "@/lib/ielts/request-body";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importAdmin } from "@/lib/ielts/admin-auth";
import { blankDocument } from "@/lib/ielts/model";
import { safePdfName, validatePdfBytes } from "@/lib/ielts/pdf-upload";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const ownerId = await importAdmin(request);
  if (!ownerId)
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  const jobs = await prisma.importJob.findMany({
    where: { ownerId },
    take: 50,
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      filename: true,
      status: true,
      page: true,
      pageCount: true,
      progress: true,
      error: true,
      testId: true,
      updatedAt: true,
      revision: true,
    },
  });
  return NextResponse.json(
    { jobs },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(request: Request) {
  const ownerId = await importAdmin(request);
  if (!ownerId)
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  if (Number(request.headers.get("content-length")) > 42 * 1024 * 1024)
    return NextResponse.json(
      { error: "Upload is too large." },
      { status: 413 },
    );
  let form: FormData | null;
  try {
    const bytes = await boundedBody(request, 42 * 1024 * 1024);
    form = await new Response(bytes, {
      headers: { "Content-Type": request.headers.get("content-type") ?? "" },
    }).formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid or oversized upload." },
      { status: 413 },
    );
  }
  const file = form?.get("file");
  const key = form?.get("answerKey");
  if (!(file instanceof File))
    return NextResponse.json({ error: "Select a PDF." }, { status: 400 });
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    validatePdfBytes(bytes, file.name, file.type);
    let answerPdf: Uint8Array<ArrayBuffer> | undefined;
    if (key instanceof File && key.size) {
      answerPdf = new Uint8Array(await key.arrayBuffer());
      validatePdfBytes(answerPdf, key.name, key.type);
    }
    const hash = createHash("sha256").update(bytes).digest("hex");
    const duplicate = await prisma.importJob.findUnique({
      where: { ownerId_hash: { ownerId, hash } },
      select: { id: true },
    });
    if (duplicate)
      return NextResponse.json(
        {
          error:
            "This PDF is already in your queue. Open or retry the existing job.",
          id: duplicate.id,
        },
        { status: 409 },
      );
    const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const task = pdfjs.getDocument({
      data: bytes.slice(),
      stopAtErrors: true,
      verbosity: 0,
    });
    let pageCount: number;
    try {
      const pdf = await task.promise;
      pageCount = pdf.numPages;
      if (!pageCount || pageCount > 150)
        throw new Error("PDF must contain between 1 and 150 pages.");
    } finally {
      await task.destroy();
    }
    if (answerPdf) {
      const keyTask = pdfjs.getDocument({
        data: answerPdf.slice(),
        stopAtErrors: true,
        verbosity: 0,
      });
      try {
        const pdf = await keyTask.promise;
        if (pdf.numPages > 50)
          throw new Error("Answer key must be at most 50 pages.");
      } finally {
        await keyTask.destroy();
      }
    }
    const moduleValue = form?.get("module");
    const moduleType =
      moduleValue === "general" || moduleValue === "listening"
        ? moduleValue
        : "academic";
    const doc = blankDocument(moduleType);
    doc.sections = [];
    doc.title = String(
      form?.get("title") || file.name.replace(/\.pdf$/i, ""),
    ).slice(0, 500);
    doc.source = String(form?.get("source") || "").slice(0, 2000);
    doc.collection = String(form?.get("collection") || "").slice(0, 200);
    const job = await prisma.importJob.create({
      data: {
        ownerId,
        filename: safePdfName(file.name),
        hash,
        pdf: bytes,
        answerPdf,
        pageCount,
        document: JSON.parse(JSON.stringify(doc)),
      },
      select: { id: true, filename: true, revision: true, pageCount: true },
    });
    return NextResponse.json({ job }, { status: 201 });
  } catch (error) {
    const safe =
      error instanceof Error &&
      /^(Only PDF|PDF must|The file|PDF appears|Answer key)/.test(error.message)
        ? error.message
        : "Unable to read this PDF. It may be encrypted, corrupted, or unsupported.";
    return NextResponse.json({ error: safe }, { status: 400 });
  }
}
