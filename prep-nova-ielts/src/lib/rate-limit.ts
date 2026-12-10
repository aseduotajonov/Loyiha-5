import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export type RateLimitRule = {
  /** Maximum number of requests allowed inside one window. */
  limit: number;
  /** Window length in seconds. */
  windowSeconds: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * Limits shared by every server instance. Buckets live in PostgreSQL, so they also
 * work on serverless hosting where in-memory counters reset on every cold start.
 */
export const rateLimits = {
  loginPerIp: { limit: 20, windowSeconds: 15 * 60 },
  loginPerEmail: { limit: 8, windowSeconds: 15 * 60 },
  registerPerIp: { limit: 5, windowSeconds: 60 * 60 },
  passwordResetPerIp: { limit: 6, windowSeconds: 60 * 60 },
  passwordResetPerEmail: { limit: 3, windowSeconds: 60 * 60 },
  verificationPerIp: { limit: 10, windowSeconds: 60 * 60 },
  verificationPerEmail: { limit: 4, windowSeconds: 60 * 60 },
  aiPerUser: { limit: 20, windowSeconds: 10 * 60 },
  uploadPerUser: { limit: 30, windowSeconds: 10 * 60 },
  checkoutPerUser: { limit: 10, windowSeconds: 10 * 60 },
  accountDeletePerUser: { limit: 5, windowSeconds: 60 * 60 },
  paymentCallbackPerIp: { limit: 300, windowSeconds: 60 },
} satisfies Record<string, RateLimitRule>;

export async function consumeRateLimit(
  key: string,
  rule: RateLimitRule,
): Promise<RateLimitResult> {
  if (process.env.RATE_LIMIT_DISABLED === "true") {
    return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 };
  }

  const window = `${Math.max(1, Math.floor(rule.windowSeconds))} seconds`;

  try {
    const rows = await prisma.$queryRaw<
      { count: number; retryAfter: number }[]
    >`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
      VALUES (${key}, 1, (NOW() AT TIME ZONE 'UTC') + ${window}::interval)
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."resetAt" <= (NOW() AT TIME ZONE 'UTC') THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimitBucket"."resetAt" <= (NOW() AT TIME ZONE 'UTC') THEN EXCLUDED."resetAt"
          ELSE "RateLimitBucket"."resetAt"
        END
      RETURNING
        "count",
        CEIL(EXTRACT(EPOCH FROM ("resetAt" - (NOW() AT TIME ZONE 'UTC'))))::int AS "retryAfter"`;

    maybeCleanup();

    const row = rows[0];
    const count = Number(row?.count ?? 1);
    const retryAfterSeconds = Math.max(
      1,
      Number(row?.retryAfter ?? rule.windowSeconds),
    );

    return {
      allowed: count <= rule.limit,
      remaining: Math.max(0, rule.limit - count),
      retryAfterSeconds,
    };
  } catch (error) {
    // Failing open keeps sign-in available if the limiter table is unavailable; the
    // failure is logged so the operator can notice it.
    console.error("Rate limiter unavailable", error);
    return { allowed: true, remaining: rule.limit, retryAfterSeconds: 0 };
  }
}

/**
 * Consumes every bucket and returns a 429 response when any of them is exhausted.
 */
export async function enforceRateLimits(
  checks: { key: string; rule: RateLimitRule }[],
): Promise<NextResponse | null> {
  let blocked: RateLimitResult | null = null;

  for (const check of checks) {
    const result = await consumeRateLimit(check.key, check.rule);
    if (
      !result.allowed &&
      (!blocked || result.retryAfterSeconds > blocked.retryAfterSeconds)
    ) {
      blocked = result;
    }
  }

  return blocked ? tooManyRequests(blocked.retryAfterSeconds) : null;
}

const userBuckets = {
  ai: rateLimits.aiPerUser,
  upload: rateLimits.uploadPerUser,
  checkout: rateLimits.checkoutPerUser,
  accountDelete: rateLimits.accountDeletePerUser,
} satisfies Record<string, RateLimitRule>;

/** Per-account limit for expensive authenticated actions (AI calls, uploads, checkout). */
export function limitUser(userId: string, bucket: keyof typeof userBuckets) {
  return enforceRateLimits([
    { key: `${bucket}:user:${userId}`, rule: userBuckets[bucket] },
  ]);
}

export function tooManyRequests(retryAfterSeconds: number) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return NextResponse.json(
    {
      error: `Too many requests. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
    },
    { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } },
  );
}

type HeaderSource =
  Headers | Record<string, string | string[] | undefined> | undefined;

export function getClientIp(headers: HeaderSource) {
  const read = (name: string) => {
    if (!headers) return undefined;
    if (headers instanceof Headers) return headers.get(name) ?? undefined;
    const value = headers[name] ?? headers[name.toLowerCase()];
    return Array.isArray(value) ? value[0] : value;
  };

  const forwarded = read("x-forwarded-for")?.split(",")[0]?.trim();
  return (
    forwarded ||
    read("x-real-ip")?.trim() ||
    read("cf-connecting-ip")?.trim() ||
    "unknown"
  );
}

function maybeCleanup() {
  if (Math.random() > 0.01) return;
  prisma.$executeRaw`
    DELETE FROM "RateLimitBucket"
    WHERE "resetAt" < (NOW() AT TIME ZONE 'UTC') - INTERVAL '1 hour'`.catch(
    () => undefined,
  );
}
