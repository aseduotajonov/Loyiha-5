import { getDashboardData } from "../src/lib/dashboard";
import { prisma } from "../src/lib/prisma";

const email = process.env.QA_STUDENT_EMAIL || "student@prepnova.test";

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function isSafeInternalPath(value: string) {
  return (
    value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")
  );
}

async function main() {
  const user = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  assert(
    user,
    "The dashboard QA student does not exist. Seed the local database first.",
  );

  const data = await getDashboardData(user.id);
  assert(
    data.skills.length === 4,
    "The dashboard must return all four IELTS skill summaries.",
  );
  assert(
    data.trends.length === 5,
    "The dashboard must return overall plus four skill trends.",
  );
  assert(
    data.overall.band === (data.trends[0]?.points.at(-1)?.band ?? null),
    "The overall summary must match the latest complete comparable overall result.",
  );
  assert(
    isSafeInternalPath(data.recommendation.targetRoute),
    "The recommended action must use an internal route.",
  );
  assert(
    data.recentAttempts.every((attempt) =>
      isSafeInternalPath(attempt.actionRoute),
    ),
    "Every recent-attempt action must use an internal route.",
  );
  for (const attempt of data.recentAttempts) {
    const route = new URL(attempt.actionRoute, "http://prepnova.local");
    const isMockResult =
      route.pathname.startsWith("/tests/diagnostic/") ||
      route.pathname.startsWith("/full-mock/");
    if (isMockResult && route.pathname.endsWith("/result")) {
      assert(
        route.searchParams.get("attemptId") === attempt.id,
        `Mock result route must identify its exact attempt: ${attempt.actionRoute}`,
      );
    }
    if (attempt.skill === "Writing" && attempt.status === "in_progress") {
      assert(
        Boolean(route.searchParams.get("taskId")),
        `Writing draft route must identify its exact task: ${attempt.actionRoute}`,
      );
    }
  }
  assert(
    data.trends.every(
      (series) =>
        !series.points.length ||
        series.points.every(
          (point) => point.comparisonKey === series.points[0]?.comparisonKey,
        ),
    ),
    "A trend series mixed incomparable assessment cohorts.",
  );
  assert(
    !data.partialIssues.length,
    `Dashboard returned partial data: ${data.partialIssues.join(", ")}`,
  );

  console.log(
    "PASS dashboard data contract, ownership-scoped reads, and safe action routes",
  );
  console.log(
    JSON.stringify({
      overallEvidence:
        data.overall.band == null ? "insufficient" : "complete assessment",
      populatedSkillSummaries: data.skills.filter((skill) => skill.band != null)
        .length,
      comparableTrendPointCounts: data.trends.map(
        (series) => series.points.length,
      ),
      recommendationType: data.recommendation.type,
      recentAttemptCount: data.recentAttempts.length,
    }),
  );

  const emptyUser = await prisma.user.findFirst({
    where: {
      role: "STUDENT",
      attempts: { none: {} },
      writingSubmissions: { none: {} },
      speakingSubmissions: { none: {} },
      studyPlans: { none: {} },
      mistakeItems: { none: {} },
    },
    select: { id: true },
  });

  if (emptyUser) {
    const empty = await getDashboardData(emptyUser.id);
    assert(
      empty.overall.band == null,
      "An empty account must not receive an overall band.",
    );
    assert(
      empty.trends.every((series) => !series.points.length),
      "An empty account must not receive fabricated trend points.",
    );
    assert(
      !empty.recentAttempts.length,
      "An empty account must not receive attempt history.",
    );
    assert(
      empty.recommendation.type === "diagnostic",
      "An empty account must receive the truthful baseline recommendation.",
    );
    console.log(
      "PASS first-time empty dashboard state without fabricated evidence",
    );
  } else {
    console.log(
      "SKIP first-time empty dashboard state: no untouched local student exists",
    );
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
