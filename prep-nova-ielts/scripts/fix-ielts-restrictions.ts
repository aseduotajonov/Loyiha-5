/**
 * Repairs answer restrictions that a bulk import wrote as an out-of-range
 * placeholder (maxWords 5 / maxNumbers 6). maxNumbers > 5 fails groupSchema,
 * so studentGroups() drops every group of the section and the runner falls
 * back to "Complete note N" prompts. Each bad restriction is recomputed from
 * its own instruction text with detectRestriction().
 *
 *   npx tsx --env-file=.env scripts/fix-ielts-restrictions.ts          # dry run
 *   npx tsx --env-file=.env scripts/fix-ielts-restrictions.ts --apply  # write
 */
import { mkdirSync, writeFileSync } from "node:fs";
import pg from "pg";
import { detectRestriction } from "../src/lib/ielts/answers";
import { groupSchema } from "../src/lib/ielts/model";

const apply = process.argv.includes("--apply");
const MAX_NUMBERS = 5;
type Json = Record<string, unknown>;

function repair(restriction: unknown): Json | null {
  if (!restriction || typeof restriction !== "object") return null;
  const r = restriction as Json;
  if (typeof r.maxNumbers !== "number" || r.maxNumbers <= MAX_NUMBERS)
    return null;
  const text = typeof r.text === "string" ? r.text : "";
  const detected = detectRestriction(text);
  const fixed: Json = { ...r, text: text || detected.text };
  delete fixed.maxWords;
  delete fixed.maxNumbers;
  if (detected.maxWords !== undefined) {
    fixed.maxWords = detected.maxWords;
    fixed.maxNumbers = detected.maxNumbers ?? 0;
  }
  return fixed;
}

/** Recursively repairs every `restriction` object inside a JSON value. */
function walk(value: unknown): { value: unknown; changed: number } {
  if (Array.isArray(value)) {
    let changed = 0;
    const out = value.map((item) => {
      const r = walk(item);
      changed += r.changed;
      return r.value;
    });
    return { value: out, changed };
  }
  if (!value || typeof value !== "object") return { value, changed: 0 };
  let changed = 0;
  const out: Json = {};
  for (const [key, child] of Object.entries(value as Json)) {
    const fixed = key === "restriction" ? repair(child) : null;
    if (fixed) {
      out[key] = fixed;
      changed++;
    } else {
      const r = walk(child);
      out[key] = r.value;
      changed += r.changed;
    }
  }
  return { value: out, changed };
}

const client = new pg.Client({
  connectionString: process.env.DATABASE_URL!.replace(/\?.*$/, ""),
});
await client.connect();

const targets = [
  { table: "TestSection", column: "questionGroups" },
  { table: "Question", column: "scoring" },
  { table: "Test", column: "authoring" },
] as const;

const backup: Record<string, { id: string; value: unknown }[]> = {};
const updates: { table: string; column: string; id: string; value: unknown }[] =
  [];
for (const { table, column } of targets) {
  const { rows } = await client.query(
    `select id, "${column}" as v from "${table}" where "${column}"::text ~ '"maxNumbers": ?([6-9]|[1-9][0-9])'`,
  );
  backup[`${table}.${column}`] = rows.map((r) => ({ id: r.id, value: r.v }));
  let count = 0;
  for (const row of rows) {
    const r = walk(row.v);
    if (!r.changed) continue;
    count += r.changed;
    updates.push({ table, column, id: row.id, value: r.value });
  }
  console.log(`${table}.${column}: ${rows.length} rows, ${count} restrictions`);
}

// Every repaired section must now pass the schema the student page uses.
const stillBad = updates.filter(
  (u) =>
    u.table === "TestSection" &&
    !groupSchema.array().safeParse(u.value).success,
);
console.log(`sections still failing groupSchema after repair: ${stillBad.length}`);

if (!apply) {
  console.log("Dry run. Re-run with --apply to write changes.");
} else if (stillBad.length) {
  console.log("Not applying: some sections would still fail validation.");
} else {
  mkdirSync("tmp", { recursive: true });
  const file = `tmp/ielts-restrictions-backup-${Date.now()}.json`;
  writeFileSync(file, JSON.stringify(backup));
  console.log(`Backup written to ${file}`);
  await client.query("begin");
  try {
    for (const u of updates)
      await client.query(
        `update "${u.table}" set "${u.column}" = $1::jsonb where id = $2`,
        [JSON.stringify(u.value), u.id],
      );
    await client.query("commit");
    console.log(`Updated ${updates.length} rows.`);
  } catch (error) {
    await client.query("rollback");
    throw error;
  }
}
await client.end();
