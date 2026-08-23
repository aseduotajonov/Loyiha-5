import { performance } from "node:perf_hooks";
import { getDashboardData } from "../src/lib/dashboard";
import { getLearnerLibrary } from "../src/lib/learner-library";
import { prisma } from "../src/lib/prisma";
import { getStudentProgress } from "../src/lib/student-dashboard";
import { getSubscriptionAccess } from "../src/lib/subscription";

const email = process.env.PERF_USER_EMAIL || "student@prepnova.test";
const iterations = Number(process.env.PERF_ITERATIONS || 3);
const user = await prisma.user.findUniqueOrThrow({
  where: { email },
  select: { id: true },
});
const loadLibrary = getLearnerLibrary as unknown as (
  userId: string,
  scope?: "all" | "listening" | "reading" | "writing" | "speaking" | "mock",
) => Promise<unknown>;

const loaders = [
  ["dashboard", () => getDashboardData(user.id)],
  ["progress-history", () => getStudentProgress(user.id)],
  [
    "progress-page-parallel",
    () =>
      Promise.all([
        getStudentProgress(user.id),
        getDashboardData(user.id),
        getSubscriptionAccess(user.id),
      ]),
  ],
  ["library-all", () => loadLibrary(user.id, "all")],
  ["library-listening", () => loadLibrary(user.id, "listening")],
  ["library-reading", () => loadLibrary(user.id, "reading")],
  ["library-writing", () => loadLibrary(user.id, "writing")],
  ["library-speaking", () => loadLibrary(user.id, "speaking")],
] as const;

try {
  const results = [];
  for (const [name, load] of loaders) {
    await load();
    const timings = [];
    let bytes = 0;
    for (let index = 0; index < iterations; index += 1) {
      const startedAt = performance.now();
      const value = await load();
      timings.push(performance.now() - startedAt);
      bytes = Buffer.byteLength(JSON.stringify(value));
    }
    timings.sort((left, right) => left - right);
    results.push({
      name,
      iterations,
      medianMs: round(timings[Math.floor(timings.length / 2)]),
      minMs: round(timings[0]),
      maxMs: round(timings.at(-1) ?? 0),
      serializedBytes: bytes,
    });
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await prisma.$disconnect();
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
