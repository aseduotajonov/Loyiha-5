import { UserRole } from "@prisma/client";
import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth";
import { hasTrustedRequestOrigin } from "@/lib/request-origin";
import { StorageConfigurationError, storeUpload } from "@/lib/storage";

export const runtime = "nodejs";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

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
      { error: "Image file is required." },
      { status: 400 },
    );
  }

  if (!allowedTypes.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPG, PNG or WEBP images are allowed." },
      { status: 400 },
    );
  }

  if (file.size > 5 * 1024 * 1024) {
    return NextResponse.json(
      { error: "Image must be 5MB or smaller." },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json({
      url: await storeUpload(file, "articles", ".png"),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof StorageConfigurationError
            ? error.message
            : "Unable to store image.",
      },
      { status: error instanceof StorageConfigurationError ? 503 : 502 },
    );
  }
}
