import { UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { StorageConfigurationError, storeUpload } from "@/lib/storage";

const allowedTypes = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/mp4",
  "audio/ogg",
]);

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);

  if (session?.user?.role !== UserRole.ADMIN) {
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

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json(
      { error: "Invalid upload form." },
      { status: 400 },
    );
  }
  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json(
      { error: "Audio file is required." },
      { status: 400 },
    );
  }

  if (file.type && !allowedTypes.has(file.type)) {
    return NextResponse.json(
      { error: "Unsupported audio type." },
      { status: 400 },
    );
  }

  if (file.size > 25 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Audio must be 25MB or smaller." },
      { status: 400 },
    );
  }

  const signature = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const marker = new TextDecoder("latin1").decode(signature);
  const validAudio =
    marker.startsWith("ID3") ||
    (signature[0] === 0xff && (signature[1] & 0xe0) === 0xe0) ||
    (marker.startsWith("RIFF") && marker.slice(8, 12) === "WAVE") ||
    marker.startsWith("OggS") ||
    marker.slice(4, 8) === "ftyp";
  if (!validAudio)
    return NextResponse.json(
      { error: "The uploaded file does not contain supported audio." },
      { status: 400 },
    );

  try {
    return NextResponse.json({
      url: await storeUpload(file, "listening", ".mp3"),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof StorageConfigurationError
            ? error.message
            : "Unable to store audio.",
      },
      { status: error instanceof StorageConfigurationError ? 503 : 502 },
    );
  }
}
