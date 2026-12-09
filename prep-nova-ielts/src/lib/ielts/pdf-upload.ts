export const MAX_PDF_BYTES = 20 * 1024 * 1024;
export function validatePdfBytes(
  bytes: Uint8Array,
  name: string,
  type: string,
) {
  if (!/\.pdf$/i.test(name) || (type && type !== "application/pdf"))
    throw new Error("Only PDF files are accepted.");
  if (!bytes.length || bytes.length > MAX_PDF_BYTES)
    throw new Error("PDF must be between 1 byte and 20 MB.");
  if (!Buffer.from(bytes.subarray(0, 5)).equals(Buffer.from("%PDF-")))
    throw new Error("The file is not a PDF.");
  if (
    !Buffer.from(bytes.subarray(Math.max(0, bytes.length - 2048))).includes(
      Buffer.from("%%EOF"),
    )
  )
    throw new Error("PDF appears truncated. Upload the complete file.");
}
export function safePdfName(name: string) {
  return name.replace(/[^\p{L}\p{N} ._-]/gu, "_").slice(0, 160);
}
