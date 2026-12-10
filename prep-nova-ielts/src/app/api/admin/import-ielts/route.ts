import { boundedBody } from "@/lib/ielts/request-body";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { importAdmin } from "@/lib/ielts/admin-auth";
import { blankDocument } from "@/lib/ielts/model";
import {
  MAX_PDF_BYTES,
  safePdfName,
  validatePdfBytes,
} from "@/lib/ielts/pdf-upload";
import {
  deleteStagedObjects,
  DirectUploadError,
  downloadStagedObject,
  isStagedImportPath,
} from "@/lib/direct-upload";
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
  const input = await readImportInput(request);
  if ("error" in input)
    return NextResponse.json({ error: input.error }, { status: input.status });
  try {
    const { file, answer, fields } = input;
    const bytes = file.bytes;
    validatePdfBytes(bytes, file.name, file.type);
    let answerPdf: Uint8Array<ArrayBuffer> | undefined;
    if (answer) {
      answerPdf = answer.bytes;
      validatePdfBytes(answerPdf, answer.name, answer.type);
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
    const moduleValue = fields.module;
    const moduleType =
      moduleValue === "general" || moduleValue === "listening"
        ? moduleValue
        : "academic";
    const doc = blankDocument(moduleType);
    doc.sections = [];
    doc.title = String(fields.title || file.name.replace(/\.pdf$/i, "")).slice(
      0,
      500,
    );
    doc.source = String(fields.source || "").slice(0, 2000);
    doc.collection = String(fields.collection || "").slice(0, 200);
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
  } finally {
    await deleteStagedObjects(input.stagedPaths);
  }
}

type PdfInput = { bytes: Uint8Array<ArrayBuffer>; name: string; type: string };
type ImportInput = {
  file: PdfInput;
  answer?: PdfInput;
  fields: Record<"title" | "source" | "collection" | "module", string>;
  stagedPaths: string[];
};

/**
 * Accepts either a multipart upload (local storage) or JSON naming PDFs the browser
 * already staged in Supabase Storage (serverless hosting, where large bodies fail).
 */
async function readImportInput(
  request: Request,
): Promise<ImportInput | { error: string; status: number }> {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || !isStagedImportPath(body.stagedPath))
      return { error: "Select a PDF.", status: 400 };
    const answerPath = isStagedImportPath(body.answerKeyPath)
      ? body.answerKeyPath
      : null;
    const stagedPaths = [body.stagedPath, ...(answerPath ? [answerPath] : [])];
    try {
      const fileBytes = await downloadStagedObject(
        body.stagedPath,
        MAX_PDF_BYTES,
      );
      const answerBytes = answerPath
        ? await downloadStagedObject(answerPath, MAX_PDF_BYTES)
        : null;
      return {
        file: {
          bytes: new Uint8Array(fileBytes),
          name: textField(body.filename) || "upload.pdf",
          type: "application/pdf",
        },
        answer: answerBytes
          ? {
              bytes: new Uint8Array(answerBytes),
              name: textField(body.answerKeyFilename) || "answer-key.pdf",
              type: "application/pdf",
            }
          : undefined,
        fields: {
          title: textField(body.title),
          source: textField(body.source),
          collection: textField(body.collection),
          module: textField(body.module),
        },
        stagedPaths,
      };
    } catch (error) {
      await deleteStagedObjects(stagedPaths);
      return {
        error:
          error instanceof DirectUploadError
            ? error.message
            : "The uploaded PDF could not be read. Upload it again.",
        status: 400,
      };
    }
  }

  let form: FormData;
  try {
    const bytes = await boundedBody(request, 42 * 1024 * 1024);
    form = await new Response(bytes, {
      headers: { "Content-Type": contentType },
    }).formData();
  } catch {
    return { error: "Invalid or oversized upload.", status: 413 };
  }
  const file = form.get("file");
  const key = form.get("answerKey");
  if (!(file instanceof File)) return { error: "Select a PDF.", status: 400 };
  return {
    file: {
      bytes: new Uint8Array(await file.arrayBuffer()),
      name: file.name,
      type: file.type,
    },
    answer:
      key instanceof File && key.size
        ? {
            bytes: new Uint8Array(await key.arrayBuffer()),
            name: key.name,
            type: key.type,
          }
        : undefined,
    fields: {
      title: textField(form.get("title")),
      source: textField(form.get("source")),
      collection: textField(form.get("collection")),
      module: textField(form.get("module")),
    },
    stagedPaths: [],
  };
}

function textField(value: unknown) {
  return typeof value === "string" ? value : "";
}
