import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import {
  createSignedUpload,
  DirectUploadError,
  isDirectUploadEnabled,
  validateDirectUpload,
} from "@/lib/direct-upload";
import { limitUser } from "@/lib/rate-limit";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { StorageConfigurationError } from "@/lib/storage";

export const runtime = "nodejs";

const signSchema = z.object({
  kind: z.enum(["listening-audio", "image", "pdf"]),
  contentType: z.string().max(120),
  size: z.number().int().positive(),
});

/**
 * Returns a signed URL the admin's browser uploads to directly. When storage is local
 * the client is told to fall back to the regular multipart upload routes.
 */
export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (session?.user?.role !== "ADMIN" || !session.user.id) {
    return NextResponse.json(
      { error: "Admin access required." },
      { status: 403 },
    );
  }
  if (!hasTrustedRequestOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 },
    );
  }

  const limited = await limitUser(session.user.id, "upload");
  if (limited) return limited;

  const parsed = signSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid upload request." },
      { status: 400 },
    );
  }

  const { kind, contentType, size } = parsed.data;
  const validation = validateDirectUpload(kind, contentType, size);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  if (!isDirectUploadEnabled()) {
    return NextResponse.json({ mode: "server" });
  }

  try {
    const signed = await createSignedUpload(kind, contentType, size);
    return NextResponse.json({ mode: "direct", ...signed });
  } catch (error) {
    if (error instanceof DirectUploadError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Signed upload creation failed", error);
    return NextResponse.json(
      {
        error:
          error instanceof StorageConfigurationError
            ? error.message
            : "Upload could not be prepared. Try again.",
      },
      { status: error instanceof StorageConfigurationError ? 503 : 502 },
    );
  }
}
