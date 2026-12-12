import { WritingTaskType, type DiagnosticRun } from "@prisma/client";
import {
  chooseCandidate,
  getFullMockProgress,
  roundToHalf,
  testCandidates,
  writingCandidates,
  type FullMockPlan,
  type FullMockSlotKey,
  type FullMockStage,
} from "@/lib/full-mock-plan";
import { prisma } from "@/lib/prisma";
import { getSubscriptionAccess, startOfCurrentMonth } from "@/lib/subscription";

/**
 * The placement diagnostic: one Listening part, one Reading passage and
 * Writing Task 1, picked from the published bank the same way a full mock is.
 * Each section runs in the exam-style runners; the run is kept in the database
 * and, once finished, its overall band becomes the learner's baseline.
 */

export const DIAGNOSTIC_MINUTES = { LISTENING: 10, READING: 20, WRITING: 20 } as const;
export const DIAGNOSTIC_TOTAL_MINUTES =
  DIAGNOSTIC_MINUTES.LISTENING + DIAGNOSTIC_MINUTES.READING + DIAGNOSTIC_MINUTES.WRITING;

/** Mid-paper sections: Listening Part 2 and Reading Passage 2 sit near the paper's average difficulty. */
const DIAGNOSTIC_SLOTS: { key: FullMockSlotKey; skill: "LISTENING" | "READING" | "WRITING"; tag?: string }[] = [
  { key: "L2", skill: "LISTENING", tag: "Part 2" },
  { key: "R2", skill: "READING", tag: "Passage 2" },
  { key: "W1", skill: "WRITING" },
];

export const DIAGNOSTIC_PATHS = {
  overview: "/tests/diagnostic",
  listening: "/tests/diagnostic/listening",
  reading: "/tests/diagnostic/reading",
} as const;

export type DiagnosticRunRecord = DiagnosticRun;

export function diagnosticRunPlan(run: Pick<DiagnosticRunRecord, "startedAt" | "steps">): FullMockPlan {
  const validKeys = new Set(DIAGNOSTIC_SLOTS.map((slot) => slot.key));
  const steps = Array.isArray(run.steps)
    ? (run.steps as FullMockPlan["steps"]).filter(
        (step) => validKeys.has(step?.key) && typeof step?.id === "string",
      )
    : [];
  return { createdAt: run.startedAt.getTime(), steps };
}

export async function getLatestDiagnosticRun(userId: string) {
  return prisma.diagnosticRun.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
}

/** The learner's unfinished run, if any: the one the section pages work on. */
export async function getOpenDiagnosticRun(userId: string) {
  const run = await getLatestDiagnosticRun(userId);
  return run && !run.completedAt ? run : null;
}

export async function getDiagnosticUsage(userId: string) {
  const [access, used] = await Promise.all([
    getSubscriptionAccess(userId),
    prisma.diagnosticRun.count({
      where: { userId, createdAt: { gte: startOfCurrentMonth() } },
    }),
  ]);
  const limit = access.entitlements.miniMocksMonthly;
  return {
    planSlug: access.plan.slug,
    used,
    limit,
    remaining: limit === null ? null : Math.max(limit - used, 0),
  };
}

export type DiagnosticStage = FullMockStage;

export type DiagnosticProgress = {
  plan: FullMockPlan;
  stages: DiagnosticStage[];
  nextStage: DiagnosticStage | null;
  finished: boolean;
  bands: {
    listening: number | null;
    reading: number | null;
    writing: number | null;
    overall: number | null;
  };
};

export async function getDiagnosticProgress(
  userId: string,
  run: Pick<DiagnosticRunRecord, "startedAt" | "steps">,
): Promise<DiagnosticProgress> {
  const plan = diagnosticRunPlan(run);
  const progress = await getFullMockProgress(userId, plan);

  const stages = progress.stages.map((stage): DiagnosticStage => {
    const step = progress.steps.find((item) => item.skill === stage.skill);
    if (stage.skill === "LISTENING" || stage.skill === "READING") {
      const listening = stage.skill === "LISTENING";
      return {
        ...stage,
        label: listening ? "Listening" : "Reading",
        title: `${step?.title ?? (listening ? "One part" : "One passage")} · ${step?.total ?? 0} questions`,
        href: listening ? DIAGNOSTIC_PATHS.listening : DIAGNOSTIC_PATHS.reading,
        reviews: stage.reviews.map((review) => ({ ...review, label: "Review answers" })),
      };
    }
    return {
      ...stage,
      label: "Writing · Task 1",
      href: stage.href.replace("from=mock", "from=diagnostic"),
    };
  });

  const writing = progress.steps.find((step) => step.key === "W1")?.band ?? null;
  const { listening, reading } = progress.bands;
  const finished = stages.length > 0 && stages.every((stage) => stage.status === "done");
  // A Writing Task 1 that could not be marked (no checks left) still finishes
  // the diagnostic: the estimate then rests on Listening and Reading.
  const available = [listening, reading, writing].filter((band): band is number => band != null);
  const overall =
    finished && listening != null && reading != null
      ? roundToHalf(available.reduce((sum, band) => sum + band, 0) / available.length)
      : null;

  return {
    plan,
    stages,
    nextStage: stages.find((stage) => stage.status !== "done") ?? null,
    finished,
    bands: { listening, reading, writing, overall },
  };
}

export type DiagnosticAvailability = {
  /** A brand-new diagnostic can be built now (monthly limit not reached). */
  canStartNew: boolean;
  /** The open diagnostic has no work yet, so its sections can be re-picked. */
  canRepick: boolean;
  usage: Awaited<ReturnType<typeof getDiagnosticUsage>>;
};

export async function getDiagnosticAvailability(
  userId: string,
  openRun: DiagnosticRunRecord | null,
  progress: DiagnosticProgress | null,
): Promise<DiagnosticAvailability> {
  const usage = await getDiagnosticUsage(userId);
  const canStartNew = usage.limit === null || usage.used < usage.limit;
  const canRepick = Boolean(
    openRun && progress && progress.stages.every((stage) => stage.status === "not-started"),
  );
  return { canStartNew, canRepick, usage };
}

async function createDiagnosticSteps(userId: string) {
  const steps: FullMockPlan["steps"] = [];
  for (const slot of DIAGNOSTIC_SLOTS) {
    const candidates =
      slot.skill === "WRITING"
        ? await writingCandidates(userId, WritingTaskType.TASK_1)
        : await testCandidates(userId, slot.skill, slot.tag!);
    const picked = chooseCandidate(candidates);
    if (picked) steps.push({ key: slot.key, id: picked.id });
  }
  return steps;
}

/**
 * Build a diagnostic for the learner. An open run nobody has worked on is
 * re-picked in place (it does not use up the monthly allowance); otherwise a
 * new run is recorded when the plan allows one. Returns null when locked.
 */
export async function startDiagnostic(userId: string) {
  const openRun = await getOpenDiagnosticRun(userId);
  const progress = openRun ? await getDiagnosticProgress(userId, openRun) : null;
  const availability = await getDiagnosticAvailability(userId, openRun, progress);

  if (openRun && availability.canRepick) {
    const steps = await createDiagnosticSteps(userId);
    if (!steps.length) return null;
    return prisma.diagnosticRun.update({
      where: { id: openRun.id },
      data: { steps, startedAt: new Date() },
    });
  }
  if (!availability.canStartNew) return null;

  const steps = await createDiagnosticSteps(userId);
  if (!steps.length) return null;
  return prisma.diagnosticRun.create({ data: { userId, steps } });
}

/**
 * Once every section is finished and scored, keep the bands on the run and
 * save the overall band as the learner's baseline on their profile.
 */
export async function finalizeDiagnostic(
  userId: string,
  run: DiagnosticRunRecord,
  progress: DiagnosticProgress,
) {
  if (run.completedAt || progress.bands.overall == null) return run;
  const completed = await prisma.diagnosticRun.update({
    where: { id: run.id },
    data: {
      listeningBand: progress.bands.listening,
      readingBand: progress.bands.reading,
      writingBand: progress.bands.writing,
      overallBand: progress.bands.overall,
      completedAt: new Date(),
    },
  });
  await prisma.profile.upsert({
    where: { userId },
    update: { currentIeltsLevel: progress.bands.overall },
    create: { userId, currentIeltsLevel: progress.bands.overall },
  });
  return completed;
}

export async function getDiagnosticHistory(userId: string) {
  return prisma.diagnosticRun.findMany({
    where: { userId, completedAt: { not: null } },
    orderBy: { completedAt: "desc" },
    take: 5,
    select: {
      id: true,
      completedAt: true,
      listeningBand: true,
      readingBand: true,
      writingBand: true,
      overallBand: true,
    },
  });
}
