import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

type UploadFolder = "articles" | "listening" | "speaking" | "writing";

export class StorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

export async function storeUpload(
  file: File,
  folder: UploadFolder,
  fallbackExtension: string,
) {
  // Never derive a public filename from the client-supplied name. A file can claim an
  // allowed MIME type while using an executable extension such as `.html`.
  const extension = getSafeUploadExtension(
    folder,
    file.type,
    fallbackExtension,
  );
  const objectPath = `${folder}/${randomUUID()}${extension}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const provider = process.env.STORAGE_PROVIDER?.toLowerCase() || "local";

  if (provider === "supabase") {
    return uploadToSupabase(
      bytes,
      objectPath,
      file.type || "application/octet-stream",
    );
  }

  if (provider !== "local") {
    throw new StorageConfigurationError(
      `Unsupported storage provider: ${provider}.`,
    );
  }

  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_LOCAL_STORAGE !== "true"
  ) {
    throw new StorageConfigurationError(
      "Durable storage is required in production. Configure STORAGE_PROVIDER=supabase.",
    );
  }

  const target = path.join(
    process.cwd(),
    "public",
    "uploads",
    ...objectPath.split("/"),
  );
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  return `/uploads/${objectPath}`;
}

export function getSafeUploadExtension(
  folder: UploadFolder,
  mimeType: string,
  fallbackExtension: string,
) {
  const normalizedType = mimeType.toLowerCase().split(";", 1)[0].trim();
  const extension = uploadExtensions[folder][normalizedType];
  if (extension) return extension;

  const safeFallback = fallbackExtension.toLowerCase();
  if (!/^\.[a-z0-9]{1,8}$/.test(safeFallback)) {
    throw new StorageConfigurationError(
      "The upload fallback extension is invalid.",
    );
  }
  return safeFallback;
}

async function uploadToSupabase(
  bytes: Buffer,
  objectPath: string,
  contentType: string,
) {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "prepnova-uploads";

  if (!baseUrl || !serviceRoleKey) {
    throw new StorageConfigurationError(
      "Supabase storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const body = new ArrayBuffer(bytes.length);
  new Uint8Array(body).set(bytes);
  const response = await fetch(
    `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodedPath}`,
    {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": contentType,
        "x-upsert": "false",
      },
      body,
      signal: AbortSignal.timeout(60_000),
    },
  );

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Storage upload failed (${response.status}): ${detail.slice(0, 300)}`,
    );
  }

  return `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`;
}

const uploadExtensions: Record<UploadFolder, Record<string, string>> = {
  articles: {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
  },
  writing: {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "image/gif": ".gif",
  },
  listening: {
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/mp4": ".m4a",
    "audio/x-m4a": ".m4a",
    "audio/m4a": ".m4a",
    "audio/ogg": ".ogg",
    "audio/webm": ".webm",
  },
  speaking: {
    "audio/webm": ".webm",
    "audio/mp4": ".m4a",
    "video/mp4": ".m4a",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/wav": ".wav",
    "audio/x-wav": ".wav",
    "audio/m4a": ".m4a",
    "audio/x-m4a": ".m4a",
  },
};
