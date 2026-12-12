import { randomUUID } from "node:crypto";
import { MAX_PDF_BYTES } from "@/lib/ielts/pdf-upload";
import {
  r2DeleteObject,
  r2GetObject,
  r2PresignPut,
  r2PublicUrl,
} from "@/lib/r2";
import {
  getStorageProvider,
  requireR2Config,
  StorageConfigurationError,
} from "@/lib/storage";

/**
 * Direct-to-storage uploads. Serverless functions reject request bodies above ~4.5 MB,
 * so large admin files (listening audio, IELTS PDFs) are sent by the browser straight
 * to Cloudflare R2 or Supabase Storage with a short-lived signed URL issued here.
 */
export type DirectUploadKind = "listening-audio" | "image" | "pdf";

type KindRule = {
  folder: string;
  maxBytes: number;
  types: Record<string, string>;
};

const kindRules: Record<DirectUploadKind, KindRule> = {
  "listening-audio": {
    folder: "listening",
    maxBytes: 100 * 1024 * 1024,
    types: {
      "audio/mpeg": ".mp3",
      "audio/mp3": ".mp3",
      "audio/wav": ".wav",
      "audio/x-wav": ".wav",
      "audio/wave": ".wav",
      "audio/mp4": ".m4a",
      "audio/x-m4a": ".m4a",
      "audio/m4a": ".m4a",
      "audio/ogg": ".ogg",
    },
  },
  image: {
    folder: "writing",
    maxBytes: 10 * 1024 * 1024,
    types: {
      "image/jpeg": ".jpg",
      "image/png": ".png",
      "image/webp": ".webp",
      "image/gif": ".gif",
    },
  },
  pdf: {
    folder: "imports",
    maxBytes: MAX_PDF_BYTES,
    types: { "application/pdf": ".pdf" },
  },
};

export function isDirectUploadEnabled() {
  const provider = getStorageProvider();
  return provider === "supabase" || provider === "r2";
}

function supabaseConfig() {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "prepnova-uploads";
  if (!baseUrl || !serviceRoleKey) {
    throw new StorageConfigurationError(
      "Supabase storage requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }
  return { baseUrl, serviceRoleKey, bucket };
}

function encodePath(objectPath: string) {
  return objectPath.split("/").map(encodeURIComponent).join("/");
}

export function validateDirectUpload(
  kind: DirectUploadKind,
  contentType: string,
  size: number,
) {
  const rule = kindRules[kind];
  const type = contentType.toLowerCase().split(";", 1)[0].trim();
  const extension = rule.types[type];
  if (!extension)
    return { ok: false as const, error: "This file type is not supported." };
  if (!Number.isFinite(size) || size <= 0 || size > rule.maxBytes) {
    return {
      ok: false as const,
      error: `The file must be ${Math.round(rule.maxBytes / 1024 / 1024)} MB or smaller.`,
    };
  }
  return { ok: true as const, extension, folder: rule.folder };
}

export async function createSignedUpload(
  kind: DirectUploadKind,
  contentType: string,
  size: number,
) {
  const validation = validateDirectUpload(kind, contentType, size);
  if (!validation.ok) throw new DirectUploadError(validation.error);

  const objectPath = `${validation.folder}/${randomUUID()}${validation.extension}`;

  if (getStorageProvider() === "r2") {
    const config = requireR2Config();
    return {
      uploadUrl: r2PresignPut(config, objectPath),
      publicUrl: r2PublicUrl(config, objectPath),
      path: objectPath,
    };
  }

  const { baseUrl, serviceRoleKey, bucket } = supabaseConfig();
  const response = await fetch(
    `${baseUrl}/storage/v1/object/upload/sign/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`,
    {
      method: "POST",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      signal: AbortSignal.timeout(20_000),
    },
  );
  const payload = (await response.json().catch(() => null)) as {
    url?: string;
  } | null;
  if (!response.ok || !payload?.url) {
    throw new Error(`Signed upload URL failed (${response.status}).`);
  }

  return {
    uploadUrl: `${baseUrl}/storage/v1${payload.url}`,
    publicUrl: `${baseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`,
    path: objectPath,
  };
}

export function isStagedImportPath(value: unknown): value is string {
  return (
    typeof value === "string" && /^imports\/[0-9a-f-]{36}\.pdf$/.test(value)
  );
}

/** Downloads a staged object server-side (no request-size limit applies). */
export async function downloadStagedObject(
  objectPath: string,
  maxBytes: number,
) {
  const response =
    getStorageProvider() === "r2"
      ? await r2GetObject(requireR2Config(), objectPath)
      : await downloadFromSupabase(objectPath);
  if (!response.ok)
    throw new DirectUploadError(
      "The uploaded file was not found. Upload it again.",
    );
  const length = Number(response.headers.get("content-length") || 0);
  if (length > maxBytes)
    throw new DirectUploadError("The uploaded file is too large.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > maxBytes)
    throw new DirectUploadError("The uploaded file is too large.");
  return bytes;
}

function downloadFromSupabase(objectPath: string) {
  const { baseUrl, serviceRoleKey, bucket } = supabaseConfig();
  return fetch(
    `${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}/${encodePath(objectPath)}`,
    {
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
      signal: AbortSignal.timeout(60_000),
    },
  );
}

export async function deleteStagedObjects(paths: string[]) {
  if (!paths.length) return;
  try {
    if (getStorageProvider() === "r2") {
      const config = requireR2Config();
      await Promise.all(paths.map((path) => r2DeleteObject(config, path)));
      return;
    }
    const { baseUrl, serviceRoleKey, bucket } = supabaseConfig();
    await fetch(`${baseUrl}/storage/v1/object/${encodeURIComponent(bucket)}`, {
      method: "DELETE",
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prefixes: paths }),
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    console.error("Staged upload cleanup failed", error);
  }
}

export class DirectUploadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DirectUploadError";
  }
}
