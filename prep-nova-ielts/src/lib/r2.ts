import { createHash, createHmac } from "node:crypto";

/**
 * Minimal Cloudflare R2 client. R2 speaks the Amazon S3 API, so every request is
 * signed with AWS Signature Version 4. Only the calls PrepNova needs are here:
 * put, get, head, delete and a presigned PUT URL for direct browser uploads.
 * It has no dependencies, so it also runs from the scripts/ folder through tsx.
 */
export type R2Config = {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  /** Public base URL of the bucket, e.g. https://media.example.com (no trailing slash). */
  publicUrl: string;
};

export const R2_ENV_NAMES = [
  "R2_ACCOUNT_ID",
  "R2_ACCESS_KEY_ID",
  "R2_SECRET_ACCESS_KEY",
  "R2_PUBLIC_URL",
] as const;

const REGION = "auto";
const SERVICE = "s3";
const EMPTY_HASH = createHash("sha256").update("").digest("hex");

/** Reads the R2 settings from the environment, or null when any is missing. */
export function readR2Config(env: Record<string, string | undefined> = process.env) {
  const accountId = env.R2_ACCOUNT_ID?.trim();
  const accessKeyId = env.R2_ACCESS_KEY_ID?.trim();
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY?.trim();
  const publicUrl = env.R2_PUBLIC_URL?.trim().replace(/\/+$/, "");
  const bucket = env.R2_BUCKET?.trim() || "prepnova-uploads";
  if (!accountId || !accessKeyId || !secretAccessKey || !publicUrl) return null;
  return {
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    publicUrl,
  } satisfies R2Config;
}

export function r2PublicUrl(config: R2Config, key: string) {
  return `${config.publicUrl}/${encodeKey(key)}`;
}

/**
 * Returns the object key behind one of this bucket's public URLs, or null when the
 * URL belongs to another host or falls outside `requiredPrefix` (e.g. "speaking/").
 */
export function r2KeyFromPublicUrl(
  config: R2Config,
  url: string,
  requiredPrefix = "",
) {
  const base = `${config.publicUrl}/`;
  if (!url.startsWith(base)) return null;
  let key: string;
  try {
    key = url
      .slice(base.length)
      .split("?", 1)[0]
      .split("/")
      .map(decodeURIComponent)
      .join("/");
  } catch {
    return null;
  }
  if (!key.startsWith(requiredPrefix)) return null;
  if (key.split("/").some((part) => !part || part === "." || part === "..")) {
    return null;
  }
  return key;
}

export async function r2PutObject(
  config: R2Config,
  key: string,
  body: Uint8Array,
  contentType: string,
  options: { cacheControl?: string; timeoutMs?: number } = {},
) {
  const headers: Record<string, string> = { "content-type": contentType };
  if (options.cacheControl) headers["cache-control"] = options.cacheControl;
  const response = await r2Fetch(config, "PUT", key, {
    headers,
    body,
    timeoutMs: options.timeoutMs ?? 60_000,
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(
      `R2 upload failed (${response.status}): ${detail.slice(0, 300)}`,
    );
  }
}

/** Returns the raw response so callers can stream it and read its headers. */
export function r2GetObject(
  config: R2Config,
  key: string,
  options: { range?: string | null; timeoutMs?: number } = {},
) {
  return r2Fetch(config, "GET", key, {
    headers: options.range ? { range: options.range } : {},
    timeoutMs: options.timeoutMs ?? 60_000,
  });
}

export async function r2ObjectExists(config: R2Config, key: string) {
  const response = await r2Fetch(config, "HEAD", key, { timeoutMs: 20_000 });
  if (response.ok) return true;
  if (response.status === 404) return false;
  throw new Error(`R2 lookup failed (${response.status}).`);
}

export async function r2DeleteObject(config: R2Config, key: string) {
  const response = await r2Fetch(config, "DELETE", key, { timeoutMs: 20_000 });
  if (!response.ok && response.status !== 404) {
    throw new Error(`R2 delete failed (${response.status}).`);
  }
}

/** A short-lived URL the browser can PUT one file to, without seeing any keys. */
export function r2PresignPut(
  config: R2Config,
  key: string,
  expiresSeconds = 600,
  now = new Date(),
) {
  const host = r2Host(config);
  const path = `/${encodeKey(config.bucket)}/${encodeKey(key)}`;
  const query = presignQuery({
    method: "PUT",
    host,
    path,
    expiresSeconds,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: REGION,
    service: SERVICE,
    now,
  });
  return `https://${host}${path}?${query}`;
}

async function r2Fetch(
  config: R2Config,
  method: "GET" | "HEAD" | "PUT" | "DELETE",
  key: string,
  options: {
    headers?: Record<string, string>;
    body?: Uint8Array;
    timeoutMs: number;
  },
) {
  const host = r2Host(config);
  const path = `/${encodeKey(config.bucket)}/${encodeKey(key)}`;
  const payloadHash = options.body
    ? createHash("sha256").update(options.body).digest("hex")
    : EMPTY_HASH;
  const headers = signHeaders({
    method,
    host,
    path,
    headers: options.headers ?? {},
    payloadHash,
    accessKeyId: config.accessKeyId,
    secretAccessKey: config.secretAccessKey,
    region: REGION,
    service: SERVICE,
    now: new Date(),
  });
  delete headers.host;
  return fetch(`https://${host}${path}`, {
    method,
    headers,
    body: options.body ? toArrayBuffer(options.body) : undefined,
    signal: AbortSignal.timeout(options.timeoutMs),
  });
}

function r2Host(config: R2Config) {
  return `${config.accountId}.r2.cloudflarestorage.com`;
}

// ---- AWS Signature Version 4 (exported for tests) ----

type SigningInput = {
  method: string;
  host: string;
  /** Already URI-encoded path, e.g. /bucket/folder/file.mp3 */
  path: string;
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  service: string;
  now: Date;
};

/** Returns the request headers, including Authorization, for a header-signed request. */
export function signHeaders(
  input: SigningInput & {
    headers: Record<string, string>;
    payloadHash: string;
  },
) {
  const { amzDate, date } = amzDates(input.now);
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(input.headers)) {
    headers[name.toLowerCase()] = value;
  }
  headers.host = input.host;
  headers["x-amz-date"] = amzDate;
  headers["x-amz-content-sha256"] = input.payloadHash;

  const names = Object.keys(headers).sort();
  const signedHeaders = names.join(";");
  const canonicalRequest = [
    input.method,
    input.path,
    "",
    names.map((name) => `${name}:${headers[name].trim()}\n`).join(""),
    signedHeaders,
    input.payloadHash,
  ].join("\n");
  const scope = `${date}/${input.region}/${input.service}/aws4_request`;
  const signature = signatureFor(input, date, amzDate, scope, canonicalRequest);
  headers.authorization =
    `AWS4-HMAC-SHA256 Credential=${input.accessKeyId}/${scope}, ` +
    `SignedHeaders=${signedHeaders}, Signature=${signature}`;
  return headers;
}

/** Returns the query string of a presigned URL (only the host header is signed). */
export function presignQuery(input: SigningInput & { expiresSeconds: number }) {
  const { amzDate, date } = amzDates(input.now);
  const scope = `${date}/${input.region}/${input.service}/aws4_request`;
  const params: Record<string, string> = {
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${input.accessKeyId}/${scope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": String(input.expiresSeconds),
    "X-Amz-SignedHeaders": "host",
  };
  const query = Object.keys(params)
    .sort()
    .map((name) => `${encodeRfc3986(name)}=${encodeRfc3986(params[name])}`)
    .join("&");
  const canonicalRequest = [
    input.method,
    input.path,
    query,
    `host:${input.host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");
  const signature = signatureFor(input, date, amzDate, scope, canonicalRequest);
  return `${query}&X-Amz-Signature=${signature}`;
}

function signatureFor(
  input: SigningInput,
  date: string,
  amzDate: string,
  scope: string,
  canonicalRequest: string,
) {
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    createHash("sha256").update(canonicalRequest).digest("hex"),
  ].join("\n");
  const dateKey = hmac(`AWS4${input.secretAccessKey}`, date);
  const regionKey = hmac(dateKey, input.region);
  const serviceKey = hmac(regionKey, input.service);
  const signingKey = hmac(serviceKey, "aws4_request");
  return createHmac("sha256", signingKey).update(stringToSign).digest("hex");
}

function hmac(key: string | Buffer, value: string) {
  return createHmac("sha256", key).update(value).digest();
}

function amzDates(now: Date) {
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  return { amzDate, date: amzDate.slice(0, 8) };
}

function encodeRfc3986(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function encodeKey(key: string) {
  return key.split("/").map(encodeRfc3986).join("/");
}

function toArrayBuffer(bytes: Uint8Array) {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}
