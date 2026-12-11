import {
  AttemptStatus,
  ContentStatus,
  SkillType,
  SubmissionStatus,
  TestType,
  WritingTaskType,
} from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";
import { getAuthSecret } from "@/lib/auth-secret";
import { estimateListeningBand } from "@/lib/listening";
import { prisma } from "@/lib/prisma";
import { estimateReadingBand } from "@/lib/reading";
import { computeWritingOverallBand } from "@/lib/writing-evaluation";

/**
 * A full mock is assembled from the published question bank: four Listening
 * parts, three Reading passages and both Writing tasks. Each step runs in the
 * regular skill runner, so the mock reuses the exam-style screens; the plan
 * itself lives in a cookie and progress is read from the learner's attempts.
 */

export const FULL_MOCK_COOKIE = "pn_full_mock";
export const FULL_MOCK_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

export type FullMockSlotKey =
  "L1" | "L2" | "L3" | "L4" | "R1" | "R2" | "R3" | "W1" | "W2";

type SlotDefinition = {
  key: FullMockSlotKey;
  skill: "LISTENING" | "READING" | "WRITING";
  label: string;
  /** Test tag for Listening/Reading slots, task type for Writing slots. */
  tag?: string;
  taskType?: WritingTaskType;
};

export const FULL_MOCK_SLOTS: SlotDefinition[] = [
  { key: "L1", skill: "LISTENING", label: "Listening · Part 1", tag: "Part 1" },
  { key: "L2", skill: "LISTENING", label: "Listening · Part 2", tag: "Part 2" },
  { key: "L3", skill: "LISTENING", label: "Listening · Part 3", tag: "Part 3" },
  { key: "L4", skill: "LISTENING", label: "Listening · Part 4", tag: "Part 4" },
  {
    key: "R1",
    skill: "READING",
    label: "Reading · Passage 1",
    tag: "Passage 1",
  },
  {
    key: "R2",
    skill: "READING",
    label: "Reading · Passage 2",
    tag: "Passage 2",
  },
  {
    key: "R3",
    skill: "READING",
    label: "Reading · Passage 3",
    tag: "Passage 3",
  },
  {
    key: "W1",
    skill: "WRITING",
    label: "Writing · Task 1",
    taskType: WritingTaskType.TASK_1,
  },
  {
    key: "W2",
    skill: "WRITING",
    label: "Writing · Task 2",
    taskType: WritingTaskType.TASK_2,
  },
];

export type FullMockPlan = {
  /** When the plan was created; only work done after this counts. */
  createdAt: number;
  steps: { key: FullMockSlotKey; id: string }[];
};

const finishedAttemptStatuses = [AttemptStatus.SUBMITTED, AttemptStatus.SCORED];
const finishedWritingStatuses = [
  SubmissionStatus.SUBMITTED,
  SubmissionStatus.EVALUATED,
];

type Candidate = {
  id: string;
  /** How many times the learner has finished this item before. */
  timesDone: number;
  /** Share of answers the learner got right across those attempts (0–1). */
  accuracy: number;
};

/**
 * Pick one item per slot. Items the learner has never finished come first, in
 * random order. Once every item in a slot has been done, repeats are allowed:
 * the one done the fewest times wins, then the one with the lowest share of
 * correct answers, and remaining ties are broken at random.
 */
export function chooseCandidate(candidates: Candidate[], random = Math.random) {
  if (!candidates.length) return null;
  const fresh = candidates.filter((candidate) => candidate.timesDone === 0);
  if (fresh.length) return fresh[Math.floor(random() * fresh.length)];

  const fewestRuns = Math.min(
    ...candidates.map((candidate) => candidate.timesDone),
  );
  const leastRun = candidates.filter(
    (candidate) => candidate.timesDone === fewestRuns,
  );
  const lowestAccuracy = Math.min(
    ...leastRun.map((candidate) => candidate.accuracy),
  );
  const weakest = leastRun.filter(
    (candidate) => Math.abs(candidate.accuracy - lowestAccuracy) < 1e-9,
  );
  return weakest[Math.floor(random() * weakest.length)];
}

export async function createFullMockPlan(
  userId: string,
): Promise<FullMockPlan> {
  const steps: FullMockPlan["steps"] = [];

  for (const slot of FULL_MOCK_SLOTS) {
    const candidates =
      slot.skill === "WRITING"
        ? await writingCandidates(userId, slot.taskType!)
        : await testCandidates(userId, slot.skill, slot.tag!);
    const picked = chooseCandidate(candidates);
    if (picked) steps.push({ key: slot.key, id: picked.id });
  }

  return { createdAt: Date.now(), steps };
}

export async function testCandidates(
  userId: string,
  skill: "LISTENING" | "READING",
  tag: string,
): Promise<Candidate[]> {
  const tests = await prisma.test.findMany({
    where: {
      status: ContentStatus.PUBLISHED,
      type: { in: [TestType.PRACTICE, TestType.SECTION] },
      tags: { has: tag },
      sections: { some: { skill: skill as SkillType } },
    },
    select: {
      id: true,
      sections: { select: { _count: { select: { questions: true } } } },
    },
  });
  if (!tests.length) return [];

  const ids = tests.map((test) => test.id);
  const [runs, correct] = await Promise.all([
    prisma.attempt.groupBy({
      by: ["testId"],
      where: {
        userId,
        testId: { in: ids },
        status: { in: finishedAttemptStatuses },
      },
      _count: { _all: true },
    }),
    prisma.attemptAnswer.findMany({
      where: {
        isCorrect: true,
        attempt: {
          userId,
          testId: { in: ids },
          status: { in: finishedAttemptStatuses },
        },
      },
      select: { attempt: { select: { testId: true } } },
    }),
  ]);

  const runsByTest = new Map(runs.map((row) => [row.testId, row._count._all]));
  const correctByTest = new Map<string, number>();
  for (const answer of correct) {
    const testId = answer.attempt.testId;
    correctByTest.set(testId, (correctByTest.get(testId) ?? 0) + 1);
  }

  return tests.map((test) => {
    const timesDone = runsByTest.get(test.id) ?? 0;
    const questions = test.sections.reduce(
      (sum, section) => sum + section._count.questions,
      0,
    );
    const possible = timesDone * questions;
    return {
      id: test.id,
      timesDone,
      accuracy: possible ? (correctByTest.get(test.id) ?? 0) / possible : 0,
    };
  });
}

export async function writingCandidates(
  userId: string,
  taskType: WritingTaskType,
): Promise<Candidate[]> {
  const tasks = await prisma.writingTask.findMany({
    where: {
      taskType,
      status: ContentStatus.PUBLISHED,
      section: {
        skill: SkillType.WRITING,
        test: {
          status: ContentStatus.PUBLISHED,
          type: { in: [TestType.SECTION, TestType.PRACTICE] },
        },
      },
    },
    select: { id: true },
  });
  if (!tasks.length) return [];

  const submissions = await prisma.writingSubmission.findMany({
    where: {
      userId,
      writingTaskId: { in: tasks.map((task) => task.id) },
      status: { in: finishedWritingStatuses },
    },
    select: {
      writingTaskId: true,
      aiEvaluation: { select: { overallBand: true } },
    },
  });

  return tasks.map((task) => {
    const done = submissions.filter(
      (submission) => submission.writingTaskId === task.id,
    );
    const bands = done
      .map((submission) => submission.aiEvaluation?.overallBand)
      .filter((band): band is number => band != null);
    return {
      id: task.id,
      timesDone: done.length,
      // For Writing the band stands in for "how much was right".
      accuracy: bands.length
        ? bands.reduce((sum, band) => sum + band, 0) / bands.length / 9
        : 0,
    };
  });
}

export function encodeFullMockPlan(plan: FullMockPlan) {
  return Buffer.from(JSON.stringify(plan)).toString("base64url");
}

function planSignature(payload: string, userId: string) {
  const secret = getAuthSecret();
  if (!secret) {
    throw new Error("NEXTAUTH_SECRET is required to sign full mock plans.");
  }
  return createHmac("sha256", secret)
    .update(`full-mock:${userId}:${payload}`)
    .digest("base64url");
}

/**
 * Cookie value for a plan: the encoded plan plus an HMAC bound to the learner,
 * so the plan cannot be edited (other tests, skipped cooldown) or reused by a
 * different account on the same browser.
 */
export function sealFullMockPlan(plan: FullMockPlan, userId: string) {
  const payload = encodeFullMockPlan(plan);
  return `${payload}.${planSignature(payload, userId)}`;
}

/** Reads a sealed plan cookie; anything unsigned, edited or someone else's is null. */
export function openFullMockPlan(
  value: string | undefined | null,
  userId: string,
): FullMockPlan | null {
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = value.slice(0, dot);
  const received = Buffer.from(value.slice(dot + 1));
  const expected = Buffer.from(planSignature(payload, userId));
  if (
    received.length !== expected.length ||
    !timingSafeEqual(received, expected)
  ) {
    return null;
  }
  return decodeFullMockPlan(payload);
}

export function decodeFullMockPlan(
  value: string | undefined | null,
): FullMockPlan | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(value, "base64url").toString("utf8"),
    ) as FullMockPlan;
    const validKeys = new Set(FULL_MOCK_SLOTS.map((slot) => slot.key));
    if (
      typeof parsed?.createdAt !== "number" ||
      !Array.isArray(parsed.steps) ||
      !parsed.steps.every(
        (step) =>
          validKeys.has(step?.key) &&
          typeof step.id === "string" &&
          step.id.length < 64,
      )
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export type FullMockStepState = {
  key: FullMockSlotKey;
  skill: "LISTENING" | "READING" | "WRITING";
  label: string;
  title: string;
  href: string;
  status: "not-started" | "in-progress" | "done";
  resultHref: string | null;
  correct: number | null;
  total: number | null;
  band: number | null;
};

/**
 * What the learner sees: Listening and Reading each run as one exam (all parts
 * together), and so does Writing (both tasks on one 60-minute clock). A plan
 * with a single Writing task (the diagnostic) keeps that task as its own stage.
 */
export type FullMockStage = {
  key: "LISTENING" | "READING" | "WRITING" | "W1" | "W2";
  skill: "LISTENING" | "READING" | "WRITING";
  label: string;
  title: string;
  href: string;
  status: "not-started" | "in-progress" | "done";
  correct: number | null;
  total: number | null;
  band: number | null;
  /** Result pages: one per part for Listening and Reading. */
  reviews: { label: string; href: string }[];
};

export type FullMockProgress = {
  plan: FullMockPlan;
  steps: FullMockStepState[];
  stages: FullMockStage[];
  completed: number;
  nextStep: FullMockStepState | null;
  nextStage: FullMockStage | null;
  bands: {
    listening: number | null;
    reading: number | null;
    writing: number | null;
    overall: number | null;
  };
  raw: {
    listening: { correct: number; total: number } | null;
    reading: { correct: number; total: number } | null;
  };
};

/** Read the learner's work since the plan was created and work out each step's state. */
export async function getFullMockProgress(
  userId: string,
  plan: FullMockPlan,
  /** Ignore work after this moment (the next mock's start), for past mocks. */
  until?: Date,
): Promise<FullMockProgress> {
  const since = new Date(plan.createdAt);
  const window = until ? { gte: since, lt: until } : { gte: since };
  const testIds = plan.steps
    .filter((step) => !step.key.startsWith("W"))
    .map((step) => step.id);
  const taskIds = plan.steps
    .filter((step) => step.key.startsWith("W"))
    .map((step) => step.id);

  const [tests, attempts, tasks, submissions] = await Promise.all([
    prisma.test.findMany({
      where: { id: { in: testIds } },
      select: {
        id: true,
        title: true,
        sections: { select: { _count: { select: { questions: true } } } },
      },
    }),
    prisma.attempt.findMany({
      where: { userId, testId: { in: testIds }, updatedAt: window },
      select: {
        id: true,
        testId: true,
        status: true,
        answers: { where: { isCorrect: true }, select: { id: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.writingTask.findMany({
      where: { id: { in: taskIds } },
      select: { id: true, title: true, taskType: true },
    }),
    prisma.writingSubmission.findMany({
      where: { userId, writingTaskId: { in: taskIds }, updatedAt: window },
      select: {
        id: true,
        writingTaskId: true,
        status: true,
        aiEvaluation: { select: { overallBand: true } },
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  const steps: FullMockStepState[] = [];
  for (const step of plan.steps) {
    const slot = FULL_MOCK_SLOTS.find((item) => item.key === step.key)!;
    if (slot.skill === "WRITING") {
      const task = tasks.find((item) => item.id === step.id);
      if (!task) continue;
      const finished = submissions.find(
        (item) =>
          item.writingTaskId === task.id &&
          item.status !== SubmissionStatus.DRAFT,
      );
      const draft = submissions.find((item) => item.writingTaskId === task.id);
      const path =
        task.taskType === WritingTaskType.TASK_1
          ? "/writing/task-1"
          : "/writing/task-2";
      steps.push({
        key: step.key,
        skill: slot.skill,
        label: slot.label,
        title: task.title ?? slot.label,
        href: `${path}?taskId=${encodeURIComponent(task.id)}&from=mock`,
        status: finished ? "done" : draft ? "in-progress" : "not-started",
        resultHref: finished ? `/writing/submissions/${finished.id}` : null,
        correct: null,
        total: null,
        band: finished?.aiEvaluation?.overallBand ?? null,
      });
      continue;
    }

    const test = tests.find((item) => item.id === step.id);
    if (!test) continue;
    const base =
      slot.skill === "LISTENING" ? "/tests/listening" : "/tests/reading";
    const finished = attempts.find(
      (item) =>
        item.testId === test.id &&
        finishedAttemptStatuses.some((status) => status === item.status),
    );
    const started = attempts.find(
      (item) =>
        item.testId === test.id && item.status === AttemptStatus.IN_PROGRESS,
    );
    const total = test.sections.reduce(
      (sum, section) => sum + section._count.questions,
      0,
    );
    steps.push({
      key: step.key,
      skill: slot.skill,
      label: slot.label,
      title: test.title.replace(/^(P\d|Passage \d|Listening \d+)\s·\s/, ""),
      href: `${base}/${test.id}`,
      status: finished ? "done" : started ? "in-progress" : "not-started",
      resultHref: finished ? `${base}/${test.id}/result/${finished.id}` : null,
      correct: finished ? finished.answers.length : null,
      total,
      band: null,
    });
  }

  const raw = (skill: "LISTENING" | "READING") => {
    const done = steps.filter(
      (step) => step.skill === skill && step.status === "done",
    );
    const all = steps.filter((step) => step.skill === skill);
    if (!all.length || done.length !== all.length) return null;
    return {
      correct: done.reduce((sum, step) => sum + (step.correct ?? 0), 0),
      total: done.reduce((sum, step) => sum + (step.total ?? 0), 0),
    };
  };
  const listeningRaw = raw("LISTENING");
  const readingRaw = raw("READING");
  // Scale to the 40-question IELTS paper before converting to a band.
  const toForty = (value: { correct: number; total: number } | null) =>
    value && value.total
      ? Math.round((value.correct / value.total) * 40)
      : null;
  const listeningForty = toForty(listeningRaw);
  const readingForty = toForty(readingRaw);
  const listening =
    listeningForty == null ? null : estimateListeningBand(listeningForty);
  const reading =
    readingForty == null ? null : estimateReadingBand(readingForty);

  const task1 = steps.find((step) => step.key === "W1");
  const task2 = steps.find((step) => step.key === "W2");
  // Task 2 counts twice as much as Task 1, as in the real test.
  const writing =
    task1?.band != null && task2?.band != null
      ? computeWritingOverallBand(task1.band, task2.band)
      : null;

  const available = [listening, reading, writing].filter(
    (band): band is number => band != null,
  );
  const allDone =
    steps.length > 0 && steps.every((step) => step.status === "done");
  const overall =
    allDone && available.length === 3
      ? roundToHalf(
          available.reduce((sum, band) => sum + band, 0) / available.length,
        )
      : null;

  const stages = buildStages(steps, { listening, reading, writing });

  return {
    plan,
    steps,
    stages,
    completed: steps.filter((step) => step.status === "done").length,
    nextStep: steps.find((step) => step.status !== "done") ?? null,
    nextStage: stages.find((stage) => stage.status !== "done") ?? null,
    bands: { listening, reading, writing, overall },
    raw: { listening: listeningRaw, reading: readingRaw },
  };
}

function buildStages(
  steps: FullMockStepState[],
  bands: {
    listening: number | null;
    reading: number | null;
    writing: number | null;
  },
): FullMockStage[] {
  const stages: FullMockStage[] = [];
  for (const skill of ["LISTENING", "READING"] as const) {
    const parts = steps.filter((step) => step.skill === skill);
    if (!parts.length) continue;
    const done = parts.every((step) => step.status === "done");
    const begun = parts.some((step) => step.status !== "not-started");
    const unit = skill === "LISTENING" ? "Part" : "Passage";
    const questions = parts.reduce((sum, step) => sum + (step.total ?? 0), 0);
    stages.push({
      key: skill,
      skill,
      label: skill === "LISTENING" ? "Listening" : "Reading",
      title: `${parts.length} ${unit.toLowerCase()}s · ${questions} questions in one test`,
      href:
        skill === "LISTENING" ? "/full-mock/listening" : "/full-mock/reading",
      status: done ? "done" : begun ? "in-progress" : "not-started",
      correct: done
        ? parts.reduce((sum, step) => sum + (step.correct ?? 0), 0)
        : null,
      total: done ? questions : null,
      band: done
        ? skill === "LISTENING"
          ? bands.listening
          : bands.reading
        : null,
      reviews: parts.flatMap((step, index) =>
        step.resultHref
          ? [{ label: `${unit} ${index + 1}`, href: step.resultHref }]
          : [],
      ),
    });
  }
  const writingSteps = steps.filter((item) => item.skill === "WRITING");
  if (writingSteps.length > 1) {
    const done = writingSteps.every((step) => step.status === "done");
    const begun = writingSteps.some((step) => step.status !== "not-started");
    stages.push({
      key: "WRITING",
      skill: "WRITING",
      label: "Writing",
      title: "Task 1 + Task 2 · 60 minutes in one test",
      href: "/full-mock/writing",
      status: done ? "done" : begun ? "in-progress" : "not-started",
      correct: null,
      total: null,
      band: done ? bands.writing : null,
      reviews: writingSteps.flatMap((step) =>
        step.resultHref
          ? [
              {
                label: step.key === "W1" ? "Task 1" : "Task 2",
                href: step.resultHref,
              },
            ]
          : [],
      ),
    });
    return stages;
  }
  for (const step of writingSteps) {
    stages.push({
      key: step.key === "W1" ? "W1" : "W2",
      skill: "WRITING",
      label: step.label,
      title: step.title,
      href: step.href,
      status: step.status,
      correct: null,
      total: null,
      band: step.band,
      reviews: step.resultHref
        ? [{ label: "Feedback", href: step.resultHref }]
        : [],
    });
  }
  return stages;
}

export function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export type FullMockAvailability = {
  /** A brand-new mock can be built now. */
  canStartNew: boolean;
  /** The current mock has no work yet, so its tests can be re-picked. */
  canRepick: boolean;
  /** When the next new mock unlocks, if it is locked. */
  nextAt: Date | null;
};

/**
 * The "one full mock every N days" cap. Re-picking the tests of a mock that has
 * no work in it yet does not count as a new mock.
 */
export async function getFullMockAvailability(
  userId: string,
  everyDays: number | null,
): Promise<
  FullMockAvailability & {
    latest: { id: string; updatedAt: Date; steps: unknown } | null;
  }
> {
  const latest = await prisma.fullMockRun.findFirst({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      createdAt: true,
      updatedAt: true,
      steps: true,
      completedAt: true,
    },
  });
  if (!everyDays || !latest) {
    return { canStartNew: true, canRepick: true, nextAt: null, latest };
  }

  const nextAt = new Date(latest.createdAt.getTime() + everyDays * DAY_MS);
  if (nextAt.getTime() <= Date.now()) {
    return { canStartNew: true, canRepick: true, nextAt: null, latest };
  }

  // A finished mock is never re-picked (and its updatedAt moved with the snapshot).
  if (latest.completedAt) {
    return { canStartNew: false, canRepick: false, nextAt, latest };
  }

  const plan = decodeFullMockPlan(
    encodeFullMockPlan({
      createdAt: latest.updatedAt.getTime(),
      steps: latest.steps as FullMockPlan["steps"],
    }),
  );
  const untouched = plan
    ? (await getFullMockProgress(userId, plan)).stages.every(
        (stage) => stage.status === "not-started",
      )
    : true;
  return { canStartNew: false, canRepick: untouched, nextAt, latest };
}

/**
 * Build a mock for the learner and record it: a new run when one is allowed,
 * otherwise a re-pick of the current untouched run. Returns null when the
 * learner has to wait for the next mock.
 */
export async function startFullMock(userId: string, everyDays: number | null) {
  const availability = await getFullMockAvailability(userId, everyDays);
  if (
    !availability.canStartNew &&
    !(availability.canRepick && availability.latest)
  ) {
    return { plan: null, nextAt: availability.nextAt };
  }

  const plan = await createFullMockPlan(userId);
  if (availability.canStartNew) {
    await prisma.fullMockRun.create({ data: { userId, steps: plan.steps } });
  } else {
    const run = await prisma.fullMockRun.update({
      where: { id: availability.latest!.id },
      data: { steps: plan.steps },
      select: { updatedAt: true },
    });
    plan.createdAt = run.updatedAt.getTime();
  }
  return { plan, nextAt: null };
}

export type FullMockHistoryItem = {
  id: string;
  number: number;
  completedAt: Date;
  listening: number | null;
  reading: number | null;
  writing: number | null;
  overall: number | null;
};

/**
 * The learner's finished mocks, newest first. A mock's bands are worked out
 * once, when every section is finished and scored, and then kept on its run.
 */
export async function getFullMockHistory(
  userId: string,
): Promise<FullMockHistoryItem[]> {
  const runs = await prisma.fullMockRun.findMany({
    where: { userId },
    orderBy: { createdAt: "asc" },
  });

  const history: FullMockHistoryItem[] = [];
  for (const [index, run] of runs.entries()) {
    let snapshot = run;
    if (!run.completedAt) {
      const plan = decodeFullMockPlan(
        encodeFullMockPlan({
          createdAt: run.updatedAt.getTime(),
          steps: run.steps as FullMockPlan["steps"],
        }),
      );
      if (!plan?.steps.length) continue;
      const progress = await getFullMockProgress(
        userId,
        plan,
        runs[index + 1]?.createdAt,
      );
      if (progress.bands.overall == null) continue;
      snapshot = await prisma.fullMockRun.update({
        where: { id: run.id },
        data: {
          listeningBand: progress.bands.listening,
          readingBand: progress.bands.reading,
          writingBand: progress.bands.writing,
          overallBand: progress.bands.overall,
          completedAt: new Date(),
        },
      });
    }
    history.push({
      id: snapshot.id,
      number: history.length + 1,
      completedAt: snapshot.completedAt!,
      listening: snapshot.listeningBand,
      reading: snapshot.readingBand,
      writing: snapshot.writingBand,
      overall: snapshot.overallBand,
    });
  }
  return history.reverse();
}
