/**
 * Browser helpers for admin uploads. With Supabase storage the file goes straight to
 * storage through a signed URL (no serverless body-size limit); with local storage the
 * existing multipart routes are used.
 */
type FileKind = "listening-audio" | "image";

const legacyRoutes: Record<FileKind, string> = {
  "listening-audio": "/api/admin/listening/upload",
  image: "/api/admin/writing/upload",
};

const typesByExtension: Record<string, string> = {
  mp3: "audio/mpeg",
  wav: "audio/wav",
  m4a: "audio/mp4",
  ogg: "audio/ogg",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
};

type SignResponse =
  | { mode: "server" }
  | { mode: "direct"; uploadUrl: string; publicUrl: string; path: string };

function contentTypeOf(file: File) {
  if (file.type) return file.type;
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  return typesByExtension[extension] ?? "application/octet-stream";
}

async function requestSignedUpload(
  file: File,
  kind: FileKind | "pdf",
): Promise<SignResponse> {
  const response = await fetch("/api/admin/uploads/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      kind,
      contentType: contentTypeOf(file),
      size: file.size,
    }),
  });
  const body = (await response.json().catch(() => null)) as
    (SignResponse & { error?: string }) | null;
  if (!response.ok || !body)
    throw new Error(body?.error ?? "Upload could not be prepared.");
  return body;
}

async function putToSignedUrl(uploadUrl: string, file: File) {
  const response = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": contentTypeOf(file), "x-upsert": "false" },
    body: file,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `Upload to storage failed (${response.status}). ${detail.slice(0, 120)}`,
    );
  }
}

/** Uploads an admin media file and returns its public URL. */
export async function uploadAdminFile(
  file: File,
  kind: FileKind,
): Promise<string> {
  const signed = await requestSignedUpload(file, kind);

  if (signed.mode === "server") {
    const form = new FormData();
    form.set("file", file);
    const response = await fetch(legacyRoutes[kind], {
      method: "POST",
      body: form,
    });
    const body = (await response.json().catch(() => null)) as {
      url?: string;
      error?: string;
    } | null;
    if (!response.ok || !body?.url)
      throw new Error(body?.error ?? "Upload failed.");
    return body.url;
  }

  await putToSignedUrl(signed.uploadUrl, file);
  return signed.publicUrl;
}

/**
 * Stages a PDF in storage for the IELTS importer. Returns the staged object path, or
 * null when storage is local and the PDF should be posted in the multipart form instead.
 */
export async function stageImportPdf(file: File): Promise<string | null> {
  const signed = await requestSignedUpload(file, "pdf");
  if (signed.mode === "server") return null;
  await putToSignedUrl(signed.uploadUrl, file);
  return signed.path;
}
