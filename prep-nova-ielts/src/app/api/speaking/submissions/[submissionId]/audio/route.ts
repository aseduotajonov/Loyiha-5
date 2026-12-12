import { readFile } from "node:fs/promises";
import path from "node:path";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { r2GetObject, r2KeyFromPublicUrl, readR2Config } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = {
  params: Promise<{ submissionId: string }>;
};

export async function GET(request: Request, context: RouteContext) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Login required." }, { status: 401 });
  }

  const { submissionId } = await context.params;
  if (!submissionId || submissionId.length > 128) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const submission = await prisma.speakingSubmission.findFirst({
    where: { id: submissionId, userId: session.user.id },
    select: { audioUrl: true },
  });
  if (!submission?.audioUrl) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  try {
    if (submission.audioUrl.startsWith("/uploads/speaking/")) {
      return serveLocalRecording(request, submission.audioUrl);
    }
    const r2 = readR2Config();
    if (r2 && submission.audioUrl.startsWith(`${r2.publicUrl}/`)) {
      return await serveR2Recording(request, submission.audioUrl);
    }
    return await serveSupabaseRecording(request, submission.audioUrl);
  } catch (error) {
    console.error("[speaking-audio] Private playback failed.", {
      submissionId,
      errorCode: getErrorCode(error),
    });
    return NextResponse.json({ error: "Recording is temporarily unavailable." }, { status: 502 });
  }
}

async function serveLocalRecording(request: Request, audioUrl: string) {
  const filename = audioUrl.slice("/uploads/speaking/".length);
  if (!/^[A-Za-z0-9_-]+\.(webm|m4a|mp3|wav)$/i.test(filename)) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const directory = path.resolve(process.cwd(), "public", "uploads", "speaking");
  const filePath = path.resolve(directory, filename);
  if (path.dirname(filePath) !== directory) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  let file: Buffer;
  try {
    file = await readFile(filePath);
  } catch (error) {
    if (isMissingFileError(error)) {
      return NextResponse.json({ error: "Recording not found." }, { status: 404 });
    }
    throw error;
  }

  const range = parseByteRange(request.headers.get("range"), file.byteLength);
  const headers = privateAudioHeaders(filename);
  headers.set("Accept-Ranges", "bytes");

  if (range) {
    const body = file.subarray(range.start, range.end + 1);
    headers.set("Content-Length", String(body.byteLength));
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${file.byteLength}`);
    return new Response(toArrayBuffer(body), { status: 206, headers });
  }

  headers.set("Content-Length", String(file.byteLength));
  return new Response(toArrayBuffer(file), { headers });
}

async function serveR2Recording(request: Request, audioUrl: string) {
  const config = readR2Config();
  const key = config && r2KeyFromPublicUrl(config, audioUrl, "speaking/");
  if (!config || !key) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const response = await r2GetObject(config, key, {
    range: request.headers.get("range"),
    timeoutMs: 30_000,
  });
  if (response.status === 404) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (!response.ok || !response.body) {
    throw new Error(`storage_http_${response.status}`);
  }

  const headers = privateAudioHeaders(key.split("/").at(-1) ?? "speaking-answer.webm");
  for (const name of ["accept-ranges", "content-length", "content-range"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

async function serveSupabaseRecording(request: Request, audioUrl: string) {
  const baseUrl = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "prepnova-uploads";
  if (!baseUrl || !serviceRoleKey) {
    return NextResponse.json({ error: "Recording is temporarily unavailable." }, { status: 503 });
  }

  const source = new URL(audioUrl);
  const configured = new URL(baseUrl);
  const expectedPrefix = `/storage/v1/object/public/${encodeURIComponent(bucket)}/speaking/`;
  if (
    source.protocol !== "https:" ||
    source.origin !== configured.origin ||
    !source.pathname.startsWith(expectedPrefix)
  ) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }

  const range = request.headers.get("range");
  const response = await fetch(source, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      ...(range ? { Range: range } : {}),
    },
    signal: AbortSignal.timeout(30_000),
  });
  if (response.status === 404) {
    return NextResponse.json({ error: "Recording not found." }, { status: 404 });
  }
  if (!response.ok || !response.body) {
    throw new Error(`storage_http_${response.status}`);
  }

  const filename = source.pathname.split("/").at(-1) ?? "speaking-answer.webm";
  const headers = privateAudioHeaders(filename);
  for (const name of ["accept-ranges", "content-length", "content-range"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

function privateAudioHeaders(filename: string) {
  return new Headers({
    "Cache-Control": "private, no-store",
    "Content-Disposition": `inline; filename="speaking-answer${path.extname(filename)}"`,
    "Content-Type": audioContentType(filename),
    "X-Content-Type-Options": "nosniff",
  });
}

function audioContentType(filename: string) {
  switch (path.extname(filename).toLowerCase()) {
    case ".m4a":
      return "audio/mp4";
    case ".mp3":
      return "audio/mpeg";
    case ".wav":
      return "audio/wav";
    default:
      return "audio/webm";
  }
}

function parseByteRange(value: string | null, size: number) {
  const match = /^bytes=(\d+)-(\d*)$/.exec(value ?? "");
  if (!match) return null;
  const start = Number(match[1]);
  const requestedEnd = match[2] ? Number(match[2]) : size - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(requestedEnd) || start >= size) {
    return null;
  }
  return { start, end: Math.min(Math.max(requestedEnd, start), size - 1) };
}

function toArrayBuffer(bytes: Uint8Array) {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function isMissingFileError(error: unknown) {
  return Boolean(error && typeof error === "object" && "code" in error && error.code === "ENOENT");
}

function getErrorCode(error: unknown) {
  return error && typeof error === "object" && "code" in error
    ? String(error.code).slice(0, 64)
    : error instanceof Error
      ? error.message.slice(0, 64)
      : "unknown";
}
