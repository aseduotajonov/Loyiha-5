import { AttemptStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function getProgressReport(userId: string) {
  const [user, attempts, aiEvaluationCount, openMistakes, vocabularyCount] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } }),
    prisma.attempt.findMany({
      where: { userId, status: AttemptStatus.SCORED },
      include: { test: true, result: true },
      orderBy: { completedAt: "desc" },
      take: 50,
    }),
    prisma.aIEvaluation.count({ where: { userId } }),
    prisma.mistakeItem.count({ where: { userId, status: { not: "RESOLVED" } } }),
    prisma.vocabularyItem.count({ where: { userId } }),
  ]);
  const scored = attempts.filter((attempt) => attempt.result?.bandScore != null);
  const averageBand = scored.length
    ? scored.reduce((total, attempt) => total + (attempt.result?.bandScore ?? 0), 0) / scored.length
    : null;

  return {
    learner: {
      name: user.name ?? "PrepNova learner",
      email: user.email,
      currentBand: user.profile?.currentIeltsLevel ?? null,
      targetBand: user.profile?.targetBand ?? null,
      examDate: user.profile?.examDate ?? null,
    },
    summary: {
      scoredTests: attempts.length,
      averageBand,
      aiEvaluationCount,
      openMistakes,
      vocabularyCount,
    },
    attempts: attempts.map((attempt) => ({
      id: attempt.id,
      test: attempt.test.title,
      submittedAt: attempt.completedAt,
      rawScore: attempt.result?.totalScore ?? null,
      bandScore: attempt.result?.bandScore ?? null,
      timeSpentSec: attempt.completedAt
        ? Math.max(
            Math.round((attempt.completedAt.getTime() - attempt.startedAt.getTime()) / 1000),
            0,
          )
        : null,
    })),
  };
}

export function progressReportToCsv(report: Awaited<ReturnType<typeof getProgressReport>>) {
  const rows: Array<Array<string | number | null>> = [
    ["PrepNova IELTS progress report"],
    ["Learner", report.learner.name],
    ["Email", report.learner.email],
    ["Current band", report.learner.currentBand],
    ["Target band", report.learner.targetBand],
    ["Average scored band", report.summary.averageBand?.toFixed(1) ?? null],
    ["Scored tests", report.summary.scoredTests],
    ["AI evaluations", report.summary.aiEvaluationCount],
    ["Open mistakes", report.summary.openMistakes],
    ["Saved vocabulary", report.summary.vocabularyCount],
    [],
    ["Test", "Submitted", "Raw score", "Band", "Time spent (seconds)"],
    ...report.attempts.map((attempt) => [
      attempt.test,
      attempt.submittedAt?.toISOString() ?? "",
      attempt.rawScore,
      attempt.bandScore,
      attempt.timeSpentSec,
    ]),
  ];
  return rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function csvCell(value: string | number | null) {
  if (value === null) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
