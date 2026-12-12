/**
 * Moves local content to production.
 *
 *   npx tsx scripts/migrate-to-production.ts upload-files [--dry-run] [--folders=listening,writing,reading,articles] [--storage=r2|supabase]
 *     Uploads public/uploads/** to Cloudflare R2 or Supabase Storage, keeping the same
 *     object paths. Files that are already there are skipped.
 *     R2 needs R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL
 *     (and R2_BUCKET if the bucket is not called prepnova-uploads).
 *     Supabase needs SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_STORAGE_BUCKET.
 *     Without --storage, R2 is used when its settings are present.
 *
 *   npx tsx scripts/migrate-to-production.ts copy-content [--dry-run] [--published-only] [--storage=r2|supabase]
 *     Copies tests (sections, passages, audio, writing/speaking tasks, questions, options)
 *     and articles from SOURCE_DATABASE_URL (local) to TARGET_DATABASE_URL (production).
 *     Every "/uploads/..." link is rewritten to the storage's public URL.
 *     Learner data (users, attempts, submissions, payments) is never copied.
 *
 * Run upload-files first, then copy-content. Both commands are safe to re-run.
 */
import "dotenv/config";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { Client } from "pg";
import { r2ObjectExists, r2PutObject, readR2Config } from "../src/lib/r2";

const args = process.argv.slice(2);
const command = args[0];
const dryRun = args.includes("--dry-run");
const publishedOnly = args.includes("--published-only");
const foldersArg = args.find((arg) => arg.startsWith("--folders="));
const folders = foldersArg
  ? foldersArg.slice("--folders=".length).split(",").filter(Boolean)
  : ["listening", "writing", "reading", "articles"];

const storageArg = args.find((arg) => arg.startsWith("--storage="));
const storage = storageArg
  ? storageArg.slice("--storage=".length)
  : readR2Config()
    ? "r2"
    : "supabase";
if (storage !== "r2" && storage !== "supabase") {
  throw new Error("--storage must be r2 or supabase.");
}

const uploadsRoot = path.join(process.cwd(), "public", "uploads");

function r2() {
  const config = readR2Config();
  if (!config)
    throw new Error(
      "Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_PUBLIC_URL.",
    );
  return config;
}

/** Public URL that "/uploads/..." links are rewritten to. */
function storagePublicBase() {
  return storage === "r2" ? r2().publicUrl : supabase().publicBase;
}

type UploadResult = "uploaded" | "existing";

function createUploader(): (
  objectPath: string,
  body: Buffer,
  type: string,
) => Promise<UploadResult> {
  if (storage === "r2") {
    const config = r2();
    return async (objectPath, body, type) => {
      if (await r2ObjectExists(config, objectPath)) return "existing";
      await r2PutObject(config, objectPath, body, type, {
        cacheControl: "public, max-age=31536000, immutable",
        timeoutMs: 300_000,
      });
      return "uploaded";
    };
  }

  const { baseUrl, key, bucket } = supabase();
  return async (objectPath, body, type) => {
    const encoded = objectPath.split("/").map(encodeURIComponent).join("/");
    const response = await fetch(
      `${baseUrl}/storage/v1/object/${bucket}/${encoded}`,
      {
        method: "POST",
        headers: {
          apikey: key,
          Authorization: `Bearer ${key}`,
          "Content-Type": type,
          "x-upsert": "false",
          "cache-control": "max-age=31536000",
        },
        body: new Uint8Array(body),
        signal: AbortSignal.timeout(300_000),
      },
    );
    if (response.ok) return "uploaded";
    const text = await response.text();
    if (/already exists|Duplicate/i.test(text)) return "existing";
    throw new Error(`${response.status} ${text.slice(0, 120)}`);
  };
}

function supabase() {
  const baseUrl = process.env.SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "prepnova-uploads";
  if (!baseUrl || !key)
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  return {
    baseUrl,
    key,
    bucket,
    publicBase: `${baseUrl}/storage/v1/object/public/${bucket}`,
  };
}

const contentTypes: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".ogg": "audio/ogg",
  ".webm": "audio/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

async function walk(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

async function uploadFiles() {
  const upload = createUploader();
  const files = (
    await Promise.all(
      folders.map((folder) => walk(path.join(uploadsRoot, folder))),
    )
  ).flat();
  let totalBytes = 0;
  for (const file of files) totalBytes += (await stat(file)).size;
  console.log(
    `${files.length} files, ${(totalBytes / 1024 / 1024).toFixed(1)} MB in ${folders.join(", ")} -> ${storage}.`,
  );
  if (dryRun) return;

  let done = 0;
  let uploaded = 0;
  let skipped = 0;
  const failed: string[] = [];
  const queue = [...files];

  async function worker() {
    for (let file = queue.shift(); file; file = queue.shift()) {
      const objectPath = path
        .relative(uploadsRoot, file)
        .split(path.sep)
        .join("/");
      const type =
        contentTypes[path.extname(file).toLowerCase()] ??
        "application/octet-stream";
      try {
        const result = await upload(objectPath, await readFile(file), type);
        if (result === "uploaded") uploaded += 1;
        else skipped += 1;
      } catch (error) {
        failed.push(
          `${objectPath}: ${error instanceof Error ? error.message : error}`,
        );
      }
      done += 1;
      if (done % 25 === 0 || done === files.length) {
        process.stdout.write(
          `\r${done}/${files.length} (uploaded ${uploaded}, existing ${skipped})`,
        );
      }
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker));
  console.log(
    `\nUploaded ${uploaded}, already present ${skipped}, failed ${failed.length}.`,
  );
  for (const line of failed.slice(0, 50)) console.log(`  FAILED ${line}`);
  if (failed.length) process.exitCode = 1;
}

type Column = { name: string; type: string };

async function columnsOf(client: Client, table: string): Promise<Column[]> {
  const result = await client.query<{ column_name: string; data_type: string }>(
    `SELECT column_name, data_type FROM information_schema.columns
     WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
    [table],
  );
  return result.rows.map((row) => ({
    name: row.column_name,
    type: row.data_type,
  }));
}

function rewriteUploads(value: string, publicBase: string) {
  return value.replace(/(^|[^A-Za-z0-9_.-])\/uploads\//g, `$1${publicBase}/`);
}

async function copyContent() {
  const sourceUrl = process.env.SOURCE_DATABASE_URL || process.env.DATABASE_URL;
  const targetUrl = process.env.TARGET_DATABASE_URL;
  if (!sourceUrl || !targetUrl) {
    throw new Error(
      "Set SOURCE_DATABASE_URL (local) and TARGET_DATABASE_URL (production).",
    );
  }
  if (sourceUrl === targetUrl)
    throw new Error("Source and target databases are the same.");
  const publicBase = storagePublicBase();

  const source = new Client({ connectionString: sourceUrl });
  const target = new Client({ connectionString: targetUrl });
  await source.connect();
  await target.connect();

  try {
    const testFilter = [`"title" NOT LIKE '[QA]%'`];
    if (publishedOnly) testFilter.push(`"status" = 'PUBLISHED'`);
    const tests = await source.query(
      `SELECT * FROM "Test" WHERE ${testFilter.join(" AND ")}`,
    );

    const existingSlugs = new Map(
      (
        await target.query<{ id: string; slug: string }>(
          `SELECT "id", "slug" FROM "Test"`,
        )
      ).rows.map((row) => [row.slug, row.id]),
    );
    const testRows = tests.rows.filter((row) => {
      const existing = existingSlugs.get(row.slug);
      if (existing && existing !== row.id) {
        console.log(
          `  skip test "${row.title}" (slug "${row.slug}" already used in target)`,
        );
        return false;
      }
      return true;
    });
    const testIds = testRows.map((row) => row.id as string);

    const sections = await selectWhereIn(
      source,
      "TestSection",
      "testId",
      testIds,
    );
    const sectionIds = sections.map((row) => row.id as string);
    const passages = await selectWhereIn(
      source,
      "ReadingPassage",
      "sectionId",
      sectionIds,
    );
    const audio = await selectWhereIn(
      source,
      "ListeningAudio",
      "sectionId",
      sectionIds,
    );
    const writing = await selectWhereIn(
      source,
      "WritingTask",
      "sectionId",
      sectionIds,
    );
    const speaking = await selectWhereIn(
      source,
      "SpeakingQuestion",
      "sectionId",
      sectionIds,
    );
    const questions = await selectWhereIn(
      source,
      "Question",
      "sectionId",
      sectionIds,
    );
    const options = await selectWhereIn(
      source,
      "QuestionOption",
      "questionId",
      questions.map((row) => row.id as string),
    );

    const articleTable = await source.query(
      `SELECT to_regclass('public."Article"') AS t`,
    );
    let articles: Record<string, unknown>[] = [];
    if (articleTable.rows[0]?.t) {
      const targetArticleSlugs = new Map(
        (
          await target.query<{ id: string; slug: string }>(
            `SELECT "id", "slug" FROM "Article"`,
          )
        ).rows.map((row) => [row.slug, row.id]),
      );
      articles = (
        await source.query(
          `SELECT * FROM "Article"${publishedOnly ? ` WHERE "status" = 'PUBLISHED'` : ""}`,
        )
      ).rows.filter((row) => {
        const existing = targetArticleSlugs.get(row.slug);
        return !existing || existing === row.id;
      });
    }

    const plan: [string, Record<string, unknown>[]][] = [
      ["Test", testRows],
      ["TestSection", sections],
      ["ReadingPassage", passages],
      ["ListeningAudio", audio],
      ["WritingTask", writing],
      ["SpeakingQuestion", speaking],
      ["Question", questions],
      ["QuestionOption", options],
      ["Article", articles],
    ];

    for (const [table, rows] of plan)
      console.log(`${table}: ${rows.length} rows`);
    if (dryRun) return;

    await target.query("BEGIN");
    for (const [table, rows] of plan) {
      if (!rows.length) continue;
      await upsertRows(target, table, rows, publicBase);
      console.log(`  copied ${table}`);
    }
    await target.query("COMMIT");
    console.log("Content copy finished.");
  } catch (error) {
    await target.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await source.end();
    await target.end();
  }
}

async function selectWhereIn(
  client: Client,
  table: string,
  column: string,
  ids: string[],
) {
  if (!ids.length) return [];
  const result = await client.query(
    `SELECT * FROM "${table}" WHERE "${column}" = ANY($1::text[])`,
    [ids],
  );
  return result.rows as Record<string, unknown>[];
}

async function upsertRows(
  client: Client,
  table: string,
  rows: Record<string, unknown>[],
  publicBase: string,
) {
  const targetColumns = await columnsOf(client, table);
  const sourceKeys = new Set(Object.keys(rows[0]));
  const columns = targetColumns.filter((column) => sourceKeys.has(column.name));
  // Author links point at local users that do not exist in production.
  const nulled = new Set(["createdById", "authorId"]);
  const perBatch = Math.max(1, Math.floor(30000 / columns.length));

  for (let offset = 0; offset < rows.length; offset += perBatch) {
    const batch = rows.slice(offset, offset + perBatch);
    const values: unknown[] = [];
    const tuples = batch.map((row) => {
      const placeholders = columns.map((column) => {
        values.push(
          prepareValue(
            row[column.name],
            column,
            nulled.has(column.name),
            publicBase,
          ),
        );
        const cast =
          column.type === "jsonb"
            ? "::jsonb"
            : column.type === "json"
              ? "::json"
              : "";
        return `$${values.length}${cast}`;
      });
      return `(${placeholders.join(", ")})`;
    });
    const names = columns.map((column) => `"${column.name}"`).join(", ");
    const updates = columns
      .filter((column) => column.name !== "id")
      .map((column) => `"${column.name}" = EXCLUDED."${column.name}"`)
      .join(", ");
    await client.query(
      `INSERT INTO "${table}" (${names}) VALUES ${tuples.join(", ")}
       ON CONFLICT ("id") DO UPDATE SET ${updates}`,
      values,
    );
  }
}

function prepareValue(
  value: unknown,
  column: Column,
  nulled: boolean,
  publicBase: string,
) {
  if (nulled || value === null || value === undefined) return null;
  if (column.type === "json" || column.type === "jsonb") {
    return rewriteUploads(JSON.stringify(value), publicBase);
  }
  if (typeof value === "string") return rewriteUploads(value, publicBase);
  if (Array.isArray(value)) {
    return value.map((item) =>
      typeof item === "string" ? rewriteUploads(item, publicBase) : item,
    );
  }
  return value;
}

async function main() {
  if (command === "upload-files") return uploadFiles();
  if (command === "copy-content") return copyContent();
  console.log(
    "Usage: npx tsx scripts/migrate-to-production.ts <upload-files|copy-content> [--dry-run] [--published-only]",
  );
  process.exitCode = 1;
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
