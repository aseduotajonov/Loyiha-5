import {
  AttemptStatus,
  SkillType,
  SubmissionStatus,
  TaskStatus,
  TestType,
  type Prisma,
} from "@prisma/client";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import {
  buildTrendSeries,
  calculateStudyStreak,
  getRecentBandChange,
  getPointBandChange,
  isDateInCurrentUtcWeek,
  type DashboardConfidence,
  type DashboardEvaluationMethod,
  type DashboardTrendPoint,
  type DashboardTrendSeries,
  type DashboardTrendSkill,
} from "@/lib/dashboard-analytics";
import {
  getMockAttemptResultRoute,
  getWritingTaskRoute,
} from "@/lib/dashboard-routes";
import { estimateListeningBand } from "@/lib/listening";
import { prisma } from "@/lib/prisma";
import { estimateReadingBand } from "@/lib/reading";
import { normalizeSpeakingEvaluation } from "@/lib/speaking";
import { getSubscriptionAccess } from "@/lib/subscription";
import { normalizeWritingEvaluation } from "@/lib/writing-evaluation";

const skillLabels: Record<SkillType, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

const skillKeys: Record<SkillType, Exclude<DashboardTrendSkill, "overall">> = {
  LISTENING: "listening",
  READING: "reading",
  WRITING: "writing",
  SPEAKING: "speaking",
};

const dashboardAttemptInclude = {
  test: {
    select: {
      id: true,
      title: true,
      type: true,
      durationMinutes: true,
      sections: {
        orderBy: { order: "asc" as const },
        select: { skill: true, _count: { select: { questions: true } } },
      },
    },
  },
  result: {
    select: {
      totalScore: true,
      bandScore: true,
      listeningScore: true,
      readingScore: true,
      writingScore: true,
      speakingScore: true,
    },
  },
  answers: {
    select: {
      isCorrect: true,
      question: {
        select: { questionType: true, section: { select: { skill: true } } },
      },
    },
  },
} satisfies Prisma.AttemptInclude;

const dashboardWritingSelect = {
  id: true,
  attemptId: true,
  status: true,
  timeSpentSec: true,
  submittedAt: true,
  createdAt: true,
  updatedAt: true,
  writingTask: {
    select: {
      id: true,
      title: true,
      taskType: true,
      section: { select: { test: { select: { title: true } } } },
    },
  },
  aiEvaluation: {
    select: {
      overallBand: true,
      criteria: true,
      provider: true,
      model: true,
      createdAt: true,
    },
  },
} satisfies Prisma.WritingSubmissionSelect;

const dashboardSpeakingSelect = {
  id: true,
  attemptId: true,
  status: true,
  durationSec: true,
  submittedAt: true,
  createdAt: true,
  updatedAt: true,
  speakingQuestion: {
    select: { id: true, title: true, part: true, topic: true },
  },
  aiEvaluation: {
    select: {
      overallBand: true,
      criteria: true,
      provider: true,
      model: true,
      createdAt: true,
    },
  },
} satisfies Prisma.SpeakingSubmissionSelect;

type DashboardAttemptRow = Prisma.AttemptGetPayload<{
  include: typeof dashboardAttemptInclude;
}>;
type DashboardWritingRow = Prisma.WritingSubmissionGetPayload<{
  select: typeof dashboardWritingSelect;
}>;
type DashboardSpeakingRow = Prisma.SpeakingSubmissionGetPayload<{
  select: typeof dashboardSpeakingSelect;
}>;

export type DashboardEvaluationStatus =
  | "converted"
  | "ai_estimated"
  | "human_reviewed"
  | "pending"
  | "insufficient_data";

export type DashboardSkillSummary = {
  skill: Exclude<DashboardTrendSkill, "overall">;
  label: string;
  band: number | null;
  targetBand: number | null;
  change: number | null;
  status: DashboardEvaluationStatus;
  evaluationMethod: string;
  confidence: DashboardConfidence | null;
  weakestArea: string | null;
  lastActivityAt: string | null;
  rawScore: number | null;
  actionRoute: string;
};

export type DashboardWeakness = {
  skill: Exclude<DashboardTrendSkill, "overall">;
  skillLabel: string;
  area: string;
  evidenceText: string;
  comparableAttemptCount: number;
  metricValue: number | null;
  metricLabel: string;
  targetRoute: string;
};

export type DashboardRecommendation = {
  type: "resume" | "plan" | "weakness" | "diagnostic";
  title: string;
  skill: Exclude<DashboardTrendSkill, "overall"> | null;
  reason: string;
  expectedOutcome: string;
  estimatedMinutes: number | null;
  targetRoute: string;
  progressPercent: number | null;
  actionLabel: string;
};

export type DashboardRecentAttempt = {
  change?: number | null;
  id: string;
  title: string;
  skill: string;
  ieltsType: null;
  status: "in_progress" | "completed" | "awaiting_evaluation" | "abandoned";
  band: number | null;
  rawScore: number | null;
  evaluationMethod: string | null;
  date: string;
  actionRoute: string;
  actionLabel: string;
};

type SubscriptionAccess = Awaited<ReturnType<typeof getSubscriptionAccess>>;

export async function getDashboardData(
  userId: string,
  initialAccess?: SubscriptionAccess,
) {
  const userPromise = prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      profile: {
        select: {
          currentIeltsLevel: true,
          targetBand: true,
          examDate: true,
          weakestSkill: true,
          studyTimePerDay: true,
        },
      },
    },
  });

  const now = new Date();
  const accessPromise = initialAccess
    ? Promise.resolve(initialAccess)
    : getSubscriptionAccess(userId);
  const resultsPromise = Promise.allSettled([
    prisma.attempt.findMany({
      where: { userId },
      include: dashboardAttemptInclude,
      orderBy: { updatedAt: "desc" },
      take: 40,
    }),
    prisma.writingSubmission.findMany({
      where: { userId },
      select: dashboardWritingSelect,
      orderBy: { updatedAt: "desc" },
      take: 16,
    }),
    prisma.speakingSubmission.findMany({
      where: { userId },
      select: dashboardSpeakingSelect,
      orderBy: { updatedAt: "desc" },
      take: 16,
    }),
    prisma.studyPlan.findFirst({
      where: { userId, isActive: true },
      select: {
        dailyStudyMinutes: true,
        dailyTasks: {
          orderBy: [{ dueDate: "desc" }, { createdAt: "desc" }],
          take: 120,
          select: {
            id: true,
            title: true,
            description: true,
            skill: true,
            actionUrl: true,
            dueDate: true,
            durationMinutes: true,
            status: true,
            completedAt: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.mistakeItem.findMany({
      where: { userId, status: { not: "RESOLVED" } },
      select: { skill: true, questionType: true, category: true },
      orderBy: { updatedAt: "desc" },
      take: 40,
    }),
    accessPromise,
  ] as const);
  const [user, results] = await Promise.all([userPromise, resultsPromise]);

  const partialIssues: string[] = [];
  const attempts = settledValue(
    results[0],
    [],
    "attempt history",
    partialIssues,
  );
  const writing = settledValue(
    results[1],
    [],
    "Writing evaluations",
    partialIssues,
  );
  const speaking = settledValue(
    results[2],
    [],
    "Speaking evaluations",
    partialIssues,
  );
  const studyPlan = settledValue(results[3], null, "study plan", partialIssues);
  const mistakes = settledValue(
    results[4],
    [],
    "saved mistakes",
    partialIssues,
  );
  const access = settledValue(results[5], null, "subscription", partialIssues);

  const rawTrendPoints = buildRawTrendPoints(attempts, writing, speaking);
  const trends = buildAllTrendSeries(rawTrendPoints);
  const targetBand = user.profile?.targetBand ?? null;
  const weakness = buildPriorityWeakness({
    attempts,
    writing,
    speaking,
    mistakes,
    trends,
    targetBand,
  });
  const skills = buildSkillSummaries(trends, targetBand, weakness);
  const overall = buildOverallSummary(
    trends.find((series) => series.skill === "overall")!,
    targetBand,
    user.profile?.currentIeltsLevel ?? null,
    skills,
  );
  const recommendation = buildRecommendation({
    attempts,
    writing,
    speaking,
    studyPlan,
    weakness,
    now,
  });
  const recentAttempts = buildRecentAttempts(attempts, writing, speaking).map(
    (row) => {
      const skill = row.skill.toLowerCase();
      const point = rawTrendPoints.find(
        (item) =>
          (item.id === row.id || item.attemptId === row.id) &&
          item.skill ===
            (skillKeys[skill.toUpperCase() as SkillType] ?? "overall") &&
          item.band === row.band,
      );
      return {
        ...row,
        change: point ? getPointBandChange(point, rawTrendPoints) : null,
      };
    },
  );
  const activity = buildActivitySummary({
    attempts,
    writing,
    speaking,
    studyPlan,
    now,
  });
  const examDate = user.profile?.examDate ?? null;
  const upcomingPlan = (studyPlan?.dailyTasks ?? [])
    .filter(
      (task) =>
        task.status !== TaskStatus.DONE &&
        task.status !== TaskStatus.SKIPPED &&
        (!task.dueDate || task.dueDate >= startOfUtcDay(now)),
    )
    .sort((left, right) => {
      if (!left.dueDate && !right.dueDate) return 0;
      if (!left.dueDate) return 1;
      if (!right.dueDate) return -1;
      return left.dueDate.getTime() - right.dueDate.getTime();
    })
    .slice(0, 3)
    .map((task) => ({
      id: task.id,
      title: task.title,
      skill: task.skill ? skillKeys[task.skill] : null,
      dueDate: task.dueDate?.toISOString() ?? null,
      durationMinutes: task.durationMinutes,
      actionRoute: task.actionUrl,
    }));

  return {
    user: {
      displayName: user.name?.trim() || "student",
      ieltsType: null as null,
      targetBand,
      examDate: examDate?.toISOString() ?? null,
      daysUntilExam: examDate ? differenceInUtcDays(examDate, now) : null,
      planName: access?.plan.name ?? null,
      planSlug: access?.plan.slug ?? null,
    },
    overall,
    skills,
    trends,
    recommendation,
    weakness,
    recentAttempts,
    upcomingPlan,
    activity,
    partialIssues,
  };
}

function buildRawTrendPoints(
  attempts: DashboardAttemptRow[],
  writing: DashboardWritingRow[],
  speaking: DashboardSpeakingRow[],
) {
  const points: DashboardTrendPoint[] = [];

  for (const attempt of attempts) {
    if (attempt.status !== AttemptStatus.SCORED || !attempt.result) continue;
    const date = (attempt.completedAt ?? attempt.updatedAt).toISOString();
    const skills = new Set(
      attempt.test.sections.map((section) => section.skill),
    );
    const isCompleteOverall =
      skills.size === 4 &&
      attempt.result.bandScore != null &&
      attempt.result.listeningScore != null &&
      attempt.result.readingScore != null &&
      attempt.result.writingScore != null &&
      attempt.result.speakingScore != null;

    if (isCompleteOverall) {
      points.push({
        id: `overall-${attempt.id}`,
        attemptId: attempt.id,
        date,
        band: attempt.result.bandScore!,
        title: attempt.test.title,
        skill: "overall",
        assessmentType: testTypeLabel(attempt.test.type),
        evaluationMethod: "combined",
        confidence: "medium",
        comparisonKey: `overall:${attempt.test.type}`,
        rawScore: null,
        actionRoute: attemptResultRoute(attempt),
      });
    }

    for (const skill of [SkillType.LISTENING, SkillType.READING] as const) {
      if (!skills.has(skill)) continue;
      const storedBand =
        skill === SkillType.LISTENING
          ? attempt.result.listeningScore
          : attempt.result.readingScore;
      // A single passage or part is stored without a band; estimate one for
      // the dashboard by scaling its accuracy to the 40-question test.
      const band = storedBand ?? estimatePartialBand(attempt, skill);
      if (band == null) continue;
      const estimated = storedBand == null;
      const key = skillKeys[skill];
      points.push({
        id: `${key}-${attempt.id}`,
        attemptId: attempt.id,
        date,
        band,
        title: attempt.test.title,
        skill: key,
        assessmentType: estimated
          ? `${skillLabels[skill]} · ${skill === SkillType.READING ? "Passage" : "Part"} estimate`
          : `${skillLabels[skill]} · ${testTypeLabel(attempt.test.type)}`,
        evaluationMethod: "objective_conversion",
        confidence: estimated ? "low" : "high",
        comparisonKey: `${key}:${attempt.test.type}`,
        rawScore: skills.size === 1 ? attempt.result.totalScore : null,
        actionRoute: attemptResultRoute(attempt),
      });
    }
  }

  for (const submission of writing) {
    const evaluation = submission.aiEvaluation;
    const band = evaluation?.overallBand;
    if (
      !evaluation ||
      band == null ||
      submission.status !== SubmissionStatus.EVALUATED
    )
      continue;
    points.push({
      id: `writing-${submission.id}`,
      attemptId: submission.attemptId,
      date: (evaluation.createdAt ?? submission.submittedAt).toISOString(),
      band,
      title:
        submission.writingTask.title ??
        submission.writingTask.section.test.title,
      skill: "writing",
      assessmentType: `Writing ${submission.writingTask.taskType === "TASK_1" ? "Task 1" : "Task 2"}`,
      evaluationMethod: "ai",
      confidence: evaluationConfidence(evaluation.provider),
      comparisonKey: `writing:${submission.writingTask.taskType}`,
      rawScore: null,
      actionRoute: `/writing/submissions/${submission.id}`,
    });
  }

  for (const submission of speaking) {
    const evaluation = submission.aiEvaluation;
    const band = evaluation?.overallBand;
    if (
      !evaluation ||
      band == null ||
      submission.status !== SubmissionStatus.EVALUATED
    )
      continue;
    points.push({
      id: `speaking-${submission.id}`,
      attemptId: submission.attemptId,
      date: (evaluation.createdAt ?? submission.submittedAt).toISOString(),
      band,
      title:
        submission.speakingQuestion.title ??
        `Speaking Part ${submission.speakingQuestion.part}`,
      skill: "speaking",
      assessmentType: `Speaking Part ${submission.speakingQuestion.part}`,
      evaluationMethod: "ai",
      confidence: evaluationConfidence(evaluation.provider),
      comparisonKey: `speaking:part-${submission.speakingQuestion.part}`,
      rawScore: null,
      actionRoute: `/speaking/result/${submission.id}`,
    });
  }

  return points;
}

function buildAllTrendSeries(points: DashboardTrendPoint[]) {
  const series: Array<[DashboardTrendSkill, string]> = [
    ["overall", "Overall"],
    ["listening", "Listening"],
    ["reading", "Reading"],
    ["writing", "Writing"],
    ["speaking", "Speaking"],
  ];
  return series.map(([skill, label]) =>
    buildTrendSeries(
      skill,
      label,
      points.filter((point) => point.skill === skill),
    ),
  );
}

function buildOverallSummary(
  series: DashboardTrendSeries,
  targetBand: number | null,
  baselineBand: number | null,
  skills: DashboardSkillSummary[],
) {
  const latest = series.points.at(-1) ?? null;
  const missingSkills = skills
    .filter((skill) => skill.band == null)
    .map((skill) => skill.label);
  const gap =
    latest && targetBand != null ? Math.max(targetBand - latest.band, 0) : null;

  return {
    band: latest?.band ?? null,
    baselineBand,
    targetBand,
    change: getRecentBandChange(series.points),
    gap,
    status: latest ? ("ai_estimated" as const) : ("insufficient_data" as const),
    evaluatedAt: latest?.date ?? null,
    evaluationMethod: latest
      ? "Combined objective and AI-estimated practice result"
      : null,
    confidence: latest?.confidence ?? null,
    assessmentType: latest?.assessmentType ?? null,
    missingSkills,
  };
}

function buildSkillSummaries(
  trends: DashboardTrendSeries[],
  targetBand: number | null,
  weakness: DashboardWeakness | null,
): DashboardSkillSummary[] {
  return (
    Object.entries(skillKeys) as Array<
      [SkillType, Exclude<DashboardTrendSkill, "overall">]
    >
  ).map(([skill, key]) => {
    const series = trends.find((item) => item.skill === key)!;
    const latest = series.points.at(-1) ?? null;
    return {
      skill: key,
      label: skillLabels[skill],
      band: latest?.band ?? null,
      targetBand,
      change: getRecentBandChange(series.points),
      status: latest
        ? methodStatus(latest.evaluationMethod)
        : "insufficient_data",
      evaluationMethod: latest
        ? methodLabel(latest.evaluationMethod)
        : "No comparable result",
      confidence: latest?.confidence ?? null,
      weakestArea: weakness?.skill === key ? weakness.area : null,
      lastActivityAt: latest?.date ?? null,
      rawScore: latest?.rawScore ?? null,
      actionRoute: skillActionRoute(key),
    };
  });
}

function buildPriorityWeakness(input: {
  attempts: DashboardAttemptRow[];
  writing: DashboardWritingRow[];
  speaking: DashboardSpeakingRow[];
  mistakes: Array<{
    skill: SkillType | null;
    questionType: string | null;
    category: string | null;
  }>;
  trends: DashboardTrendSeries[];
  targetBand: number | null;
}) {
  const candidates: WeaknessCandidate[] = [];
  const objectiveGroups = new Map<
    string,
    {
      skill: "listening" | "reading";
      area: string;
      correct: number;
      total: number;
      attempts: Set<string>;
    }
  >();

  for (const attempt of input.attempts) {
    if (attempt.status !== AttemptStatus.SCORED) continue;
    for (const answer of attempt.answers) {
      if (answer.isCorrect == null) continue;
      const skill = answer.question.section.skill;
      if (skill !== SkillType.LISTENING && skill !== SkillType.READING)
        continue;
      const key = `${skill}:${answer.question.questionType}`;
      const existing = objectiveGroups.get(key) ?? {
        skill: skillKeys[skill] as "listening" | "reading",
        area: humanizeToken(answer.question.questionType),
        correct: 0,
        total: 0,
        attempts: new Set<string>(),
      };
      existing.total += 1;
      if (answer.isCorrect) existing.correct += 1;
      existing.attempts.add(attempt.id);
      objectiveGroups.set(key, existing);
    }
  }

  for (const group of objectiveGroups.values()) {
    const attemptCount = group.attempts.size;
    const accuracy = Math.round((group.correct / group.total) * 100);
    if (attemptCount < 2 || group.total < 4 || accuracy >= 70) continue;
    candidates.push({
      skill: group.skill,
      area: group.area,
      evidenceText: `${accuracy}% accuracy across ${attemptCount} comparable ${skillLabel(group.skill)} attempts.`,
      count: attemptCount,
      metricValue: accuracy,
      metricLabel: "accuracy",
      severity: (70 - accuracy) / 10,
    });
  }

  addWritingCriterionCandidates(candidates, input.writing, input.targetBand);
  addSpeakingCriterionCandidates(candidates, input.speaking, input.targetBand);
  addSavedMistakeCandidates(candidates, input.mistakes);

  if (input.targetBand != null) {
    for (const series of input.trends.filter(
      (item) => item.skill !== "overall",
    )) {
      if (series.points.length < 2) continue;
      const latest = series.points.at(-1)!;
      const gap = input.targetBand - latest.band;
      if (gap <= 0) continue;
      candidates.push({
        skill: series.skill as Exclude<DashboardTrendSkill, "overall">,
        area: `${series.label} band gap`,
        evidenceText: `Band ${latest.band.toFixed(1)} across ${series.points.length} comparable results, ${gap.toFixed(1)} below your target.`,
        count: series.points.length,
        metricValue: latest.band,
        metricLabel: "band",
        severity: gap,
      });
    }
  }

  // While Speaking is closed, never send the learner there as their next step.
  const selected = candidates
    .filter((candidate) => SPEAKING_ENABLED || candidate.skill !== "speaking")
    .sort((left, right) => right.severity - left.severity)[0];
  if (!selected) return null;
  return {
    skill: selected.skill,
    skillLabel: skillLabel(selected.skill),
    area: selected.area,
    evidenceText: selected.evidenceText,
    comparableAttemptCount: selected.count,
    metricValue: selected.metricValue,
    metricLabel: selected.metricLabel,
    targetRoute: skillActionRoute(selected.skill),
  } satisfies DashboardWeakness;
}

function addSavedMistakeCandidates(
  candidates: WeaknessCandidate[],
  mistakes: Array<{
    skill: SkillType | null;
    questionType: string | null;
    category: string | null;
  }>,
) {
  const groups = new Map<
    string,
    {
      skill: Exclude<DashboardTrendSkill, "overall">;
      area: string;
      count: number;
    }
  >();

  for (const mistake of mistakes) {
    if (!mistake.skill) continue;
    const area = humanizeToken(
      mistake.category || mistake.questionType || "saved mistakes",
    );
    const skill = skillKeys[mistake.skill];
    const key = `${skill}:${area}`;
    const existing = groups.get(key) ?? { skill, area, count: 0 };
    existing.count += 1;
    groups.set(key, existing);
  }

  for (const group of groups.values()) {
    if (group.count < 2) continue;
    candidates.push({
      skill: group.skill,
      area: group.area,
      evidenceText: `${group.count} unresolved saved mistakes are tagged to this area.`,
      count: group.count,
      metricValue: group.count,
      metricLabel: "open mistakes",
      severity: Math.min(group.count / 5, 2),
    });
  }
}

type WeaknessCandidate = {
  skill: Exclude<DashboardTrendSkill, "overall">;
  area: string;
  evidenceText: string;
  count: number;
  metricValue: number;
  metricLabel: string;
  severity: number;
};

function addWritingCriterionCandidates(
  candidates: WeaknessCandidate[],
  writing: DashboardWritingRow[],
  targetBand: number | null,
) {
  const groups = new Map<string, number[]>();
  for (const submission of writing) {
    if (!submission.aiEvaluation) continue;
    const parsed = normalizeWritingEvaluation(
      submission.aiEvaluation.criteria,
      submission.writingTask.taskType,
      submission.aiEvaluation.overallBand,
    ).data;
    if (!parsed) continue;
    const values: Array<[string, number | null]> = [
      [
        submission.writingTask.taskType === "TASK_1"
          ? "Task Achievement"
          : "Task Response",
        submission.writingTask.taskType === "TASK_1"
          ? parsed.taskAchievement
          : parsed.taskResponse,
      ],
      ["Coherence and Cohesion", parsed.coherenceAndCohesion],
      ["Lexical Resource", parsed.lexicalResource],
      ["Grammatical Range and Accuracy", parsed.grammaticalRangeAndAccuracy],
    ];
    for (const [label, value] of values) {
      if (value == null) continue;
      groups.set(label, [...(groups.get(label) ?? []), value]);
    }
  }
  addCriterionGroups(candidates, "writing", groups, targetBand);
}

function addSpeakingCriterionCandidates(
  candidates: WeaknessCandidate[],
  speaking: DashboardSpeakingRow[],
  targetBand: number | null,
) {
  const groups = new Map<string, number[]>();
  for (const submission of speaking) {
    if (!submission.aiEvaluation?.criteria) continue;
    const parsed = normalizeSpeakingEvaluation(
      submission.aiEvaluation.criteria,
    );
    const values: Array<[string, number]> = [
      ["Fluency and Coherence", parsed.fluencyAndCoherence],
      ["Lexical Resource", parsed.lexicalResource],
      ["Grammatical Range and Accuracy", parsed.grammaticalRangeAndAccuracy],
      ["Pronunciation", parsed.pronunciationEstimate],
    ];
    for (const [label, value] of values) {
      if (value <= 0) continue;
      groups.set(label, [...(groups.get(label) ?? []), value]);
    }
  }
  addCriterionGroups(candidates, "speaking", groups, targetBand);
}

function addCriterionGroups(
  candidates: WeaknessCandidate[],
  skill: "writing" | "speaking",
  groups: Map<string, number[]>,
  targetBand: number | null,
) {
  for (const [area, values] of groups) {
    if (values.length < 2) continue;
    const average = roundToHalf(
      values.reduce((sum, value) => sum + value, 0) / values.length,
    );
    const reference = targetBand ?? 6.5;
    if (average >= reference) continue;
    candidates.push({
      skill,
      area,
      evidenceText: `Average criterion band ${average.toFixed(1)} across ${values.length} evaluated responses.`,
      count: values.length,
      metricValue: average,
      metricLabel: "criterion band",
      severity: reference - average,
    });
  }
}

function buildRecommendation(input: {
  attempts: DashboardAttemptRow[];
  writing: DashboardWritingRow[];
  speaking: DashboardSpeakingRow[];
  studyPlan: {
    dailyStudyMinutes: number | null;
    dailyTasks: Array<DashboardTask>;
  } | null;
  weakness: DashboardWeakness | null;
  now: Date;
}): DashboardRecommendation {
  const resumeCandidates: Array<{
    updatedAt: Date;
    recommendation: DashboardRecommendation;
  }> = [];
  const activeAttempt = input.attempts.find(
    (attempt) => attempt.status === AttemptStatus.IN_PROGRESS,
  );
  if (activeAttempt) {
    const total = activeAttempt.test.sections.reduce(
      (sum, section) => sum + section._count.questions,
      0,
    );
    resumeCandidates.push({
      updatedAt: activeAttempt.updatedAt,
      recommendation: {
        type: "resume",
        title: `Continue ${activeAttempt.test.title}`,
        skill: attemptPrimarySkill(activeAttempt),
        reason:
          "Your latest position, answers, and remaining time are saved to this account.",
        expectedOutcome:
          "Finish the current activity and add a comparable result to your history.",
        estimatedMinutes:
          activeAttempt.timeRemainingSec != null
            ? Math.max(Math.ceil(activeAttempt.timeRemainingSec / 60), 1)
            : activeAttempt.test.durationMinutes,
        targetRoute: attemptStartRoute(activeAttempt),
        progressPercent: total
          ? Math.min(
              Math.round((activeAttempt.currentQuestionIndex / total) * 100),
              100,
            )
          : null,
        actionLabel: "Resume activity",
      },
    });
  }
  const writingDraft = input.writing.find(
    (item) => item.status === SubmissionStatus.DRAFT,
  );
  if (writingDraft) {
    resumeCandidates.push({
      updatedAt: writingDraft.updatedAt,
      recommendation: {
        type: "resume",
        title: `Continue ${writingDraft.writingTask.title ?? "your Writing draft"}`,
        skill: "writing",
        reason: "Your latest Writing draft is saved and ready to continue.",
        expectedOutcome:
          "Complete the response and receive criterion-level practice feedback.",
        estimatedMinutes:
          writingDraft.writingTask.taskType === "TASK_1" ? 20 : 40,
        targetRoute: getWritingTaskRoute(
          writingDraft.writingTask.taskType,
          writingDraft.writingTask.id,
        ),
        progressPercent: null,
        actionLabel: "Continue draft",
      },
    });
  }
  const speakingDraft = input.speaking.find(
    (item) => item.status === SubmissionStatus.DRAFT,
  );
  if (SPEAKING_ENABLED && speakingDraft) {
    resumeCandidates.push({
      updatedAt: speakingDraft.updatedAt,
      recommendation: {
        type: "resume",
        title: `Continue ${speakingDraft.speakingQuestion.title ?? `Speaking Part ${speakingDraft.speakingQuestion.part}`}`,
        skill: "speaking",
        reason: "Your Speaking draft is saved without a completed evaluation.",
        expectedOutcome:
          "Finish the transcript review and generate structured practice feedback.",
        estimatedMinutes: 8,
        targetRoute: `/speaking/practice?questionId=${encodeURIComponent(speakingDraft.speakingQuestion.id)}`,
        progressPercent: null,
        actionLabel: "Continue speaking",
      },
    });
  }
  const resume = resumeCandidates.sort(
    (left, right) => right.updatedAt.getTime() - left.updatedAt.getTime(),
  )[0];
  if (resume) return resume.recommendation;

  const pendingTasks = (input.studyPlan?.dailyTasks ?? []).filter(
    (task) =>
      task.status !== TaskStatus.DONE && task.status !== TaskStatus.SKIPPED,
  );
  const task =
    pendingTasks.find(
      (item) => item.dueDate && isSameUtcDay(item.dueDate, input.now),
    ) ??
    [...pendingTasks]
      .filter((item) => item.dueDate && item.dueDate > input.now)
      .sort(
        (left, right) => left.dueDate!.getTime() - right.dueDate!.getTime(),
      )[0] ??
    pendingTasks[0];
  if (task) {
    return {
      type: "plan",
      title: task.title,
      skill: task.skill ? skillKeys[task.skill] : null,
      reason:
        task.description ||
        "This is the next pending activity in your active study plan.",
      expectedOutcome:
        "Complete the next planned step and keep your weekly plan current.",
      estimatedMinutes: task.durationMinutes,
      targetRoute: task.actionUrl || "/tests",
      progressPercent: null,
      actionLabel: "Start planned activity",
    };
  }

  if (input.weakness) {
    return {
      type: "weakness",
      title: `Practise ${input.weakness.area}`,
      skill: input.weakness.skill,
      reason: input.weakness.evidenceText,
      expectedOutcome: `Build another comparable ${input.weakness.skillLabel} result while targeting this evidence-backed gap.`,
      estimatedMinutes: 20,
      targetRoute: input.weakness.targetRoute,
      progressPercent: null,
      actionLabel: "Start focused practice",
    };
  }

  return {
    type: "diagnostic",
    title: "Complete the diagnostic test",
    skill: null,
    reason:
      "Not enough comparable evidence is available for a personalized recommendation.",
    expectedOutcome:
      "Create a baseline across skills and see where to focus first.",
    estimatedMinutes: 50,
    targetRoute: "/tests/diagnostic",
    progressPercent: null,
    actionLabel: "Take the diagnostic",
  };
}

type DashboardTask = {
  id: string;
  title: string;
  description: string | null;
  skill: SkillType | null;
  actionUrl: string | null;
  dueDate: Date | null;
  durationMinutes: number | null;
  status: TaskStatus;
  completedAt: Date | null;
};

function buildRecentAttempts(
  attempts: DashboardAttemptRow[],
  writing: DashboardWritingRow[],
  speaking: DashboardSpeakingRow[],
) {
  const rows: DashboardRecentAttempt[] = attempts.map((attempt) => {
    const status = attemptStatus(attempt.status, Boolean(attempt.result));
    return {
      id: attempt.id,
      title: attempt.test.title,
      skill: attemptSkillLabel(attempt),
      ieltsType: null,
      status,
      band: attempt.result?.bandScore ?? null,
      rawScore: attempt.result?.totalScore ?? null,
      evaluationMethod: attempt.result
        ? attempt.test.sections.length > 1
          ? "Combined practice estimate"
          : attempt.test.sections[0]?.skill === SkillType.LISTENING ||
              attempt.test.sections[0]?.skill === SkillType.READING
            ? "Objective conversion"
            : "Practice estimate"
        : null,
      date: (attempt.completedAt ?? attempt.updatedAt).toISOString(),
      actionRoute:
        status === "in_progress" || status === "abandoned"
          ? attemptStartRoute(attempt)
          : attemptResultRoute(attempt),
      actionLabel:
        status === "in_progress"
          ? "Continue"
          : status === "abandoned"
            ? "Retry"
            : status === "completed"
              ? "Review"
              : "View",
    };
  });

  for (const submission of writing.filter((item) => !item.attemptId)) {
    const status = submissionStatus(submission.status);
    rows.push({
      id: `writing-${submission.id}`,
      title:
        submission.writingTask.title ??
        submission.writingTask.section.test.title,
      skill: "Writing",
      ieltsType: null,
      status,
      band: submission.aiEvaluation?.overallBand ?? null,
      rawScore: null,
      evaluationMethod: submission.aiEvaluation
        ? "AI-estimated practice feedback"
        : null,
      date: (
        submission.aiEvaluation?.createdAt ?? submission.updatedAt
      ).toISOString(),
      actionRoute:
        status === "in_progress"
          ? getWritingTaskRoute(
              submission.writingTask.taskType,
              submission.writingTask.id,
            )
          : `/writing/submissions/${submission.id}`,
      actionLabel: status === "in_progress" ? "Continue" : "View feedback",
    });
  }

  for (const submission of speaking.filter((item) => !item.attemptId)) {
    const status = submissionStatus(submission.status);
    // Unfinished Speaking drafts cannot be continued while Speaking is closed;
    // evaluated ones stay, since their feedback pages still work.
    if (!SPEAKING_ENABLED && status === "in_progress") continue;
    rows.push({
      id: `speaking-${submission.id}`,
      title:
        submission.speakingQuestion.title ??
        `Speaking Part ${submission.speakingQuestion.part}`,
      skill: "Speaking",
      ieltsType: null,
      status,
      band: submission.aiEvaluation?.overallBand ?? null,
      rawScore: null,
      evaluationMethod: submission.aiEvaluation
        ? "AI-estimated practice feedback"
        : null,
      date: (
        submission.aiEvaluation?.createdAt ?? submission.updatedAt
      ).toISOString(),
      actionRoute:
        status === "in_progress"
          ? `/speaking/practice?questionId=${encodeURIComponent(submission.speakingQuestion.id)}`
          : `/speaking/result/${submission.id}`,
      actionLabel: status === "in_progress" ? "Continue" : "View feedback",
    });
  }

  return rows
    .sort(
      (left, right) =>
        new Date(right.date).getTime() - new Date(left.date).getTime(),
    )
    .slice(0, 8);
}

function buildActivitySummary(input: {
  attempts: DashboardAttemptRow[];
  writing: DashboardWritingRow[];
  speaking: DashboardSpeakingRow[];
  studyPlan: {
    dailyStudyMinutes: number | null;
    dailyTasks: DashboardTask[];
  } | null;
  now: Date;
}) {
  const standaloneWriting = input.writing.filter((item) => !item.attemptId);
  const standaloneSpeaking = input.speaking.filter((item) => !item.attemptId);
  const activityDates = [
    ...input.attempts.map((item) => item.completedAt ?? item.updatedAt),
    ...standaloneWriting.map((item) => item.updatedAt),
    ...standaloneSpeaking.map((item) => item.updatedAt),
    ...(input.studyPlan?.dailyTasks.flatMap((item) =>
      item.completedAt ? [item.completedAt] : [],
    ) ?? []),
  ];
  const weekAttempts = input.attempts.filter(
    (item) =>
      item.completedAt && isDateInCurrentUtcWeek(item.completedAt, input.now),
  );
  const weekWriting = standaloneWriting.filter((item) =>
    isDateInCurrentUtcWeek(item.updatedAt, input.now),
  );
  const weekSpeaking = standaloneSpeaking.filter((item) =>
    isDateInCurrentUtcWeek(item.updatedAt, input.now),
  );
  const weekTasks = (input.studyPlan?.dailyTasks ?? []).filter(
    (item) => item.dueDate && isDateInCurrentUtcWeek(item.dueDate, input.now),
  );
  const activeDays = new Set(
    activityDates
      .filter((date) => isDateInCurrentUtcWeek(date, input.now))
      .map((date) => date.toISOString().slice(0, 10)),
  ).size;
  const attemptSeconds = weekAttempts.reduce((sum, attempt) => {
    const elapsed = attempt.completedAt
      ? Math.max(
          (attempt.completedAt.getTime() - attempt.startedAt.getTime()) / 1000,
          0,
        )
      : 0;
    const cap = attempt.test.durationMinutes
      ? attempt.test.durationMinutes * 60
      : elapsed;
    return sum + Math.min(elapsed, cap);
  }, 0);
  const writingSeconds = weekWriting.reduce(
    (sum, item) => sum + (item.timeSpentSec ?? 0),
    0,
  );
  const speakingSeconds = weekSpeaking.reduce(
    (sum, item) => sum + (item.durationSec ?? 0),
    0,
  );

  return {
    currentStreak: calculateStudyStreak(activityDates, input.now),
    weeklyGoal: weekTasks.length,
    completedWeeklyGoal: weekTasks.filter(
      (item) => item.status === TaskStatus.DONE,
    ).length,
    recordedActivities:
      weekAttempts.length + weekWriting.length + weekSpeaking.length,
    studyMinutesThisWeek: Math.round(
      (attemptSeconds + writingSeconds + speakingSeconds) / 60,
    ),
    activeDaysThisWeek: activeDays,
    plannedMinutesPerDay: input.studyPlan?.dailyStudyMinutes ?? null,
  };
}

function settledValue<T>(
  result: PromiseSettledResult<T>,
  fallback: T,
  label: string,
  issues: string[],
) {
  if (result.status === "fulfilled") return result.value;
  issues.push(label);
  return fallback;
}

function evaluationConfidence(provider: string | null): DashboardConfidence {
  return provider && provider !== "mock" ? "medium" : "low";
}

function methodStatus(
  method: DashboardEvaluationMethod,
): DashboardEvaluationStatus {
  if (method === "objective_conversion") return "converted";
  if (method === "human") return "human_reviewed";
  return "ai_estimated";
}

function estimatePartialBand(
  attempt: DashboardAttemptRow,
  skill: typeof SkillType.LISTENING | typeof SkillType.READING,
) {
  const raw = attempt.result?.totalScore;
  if (raw == null || attempt.test.sections.length !== 1) return null;
  const total = attempt.test.sections[0]._count.questions;
  if (total <= 0 || total >= 40) return null;
  const scaled = Math.round((Math.min(raw, total) / total) * 40);
  return skill === SkillType.LISTENING
    ? estimateListeningBand(scaled)
    : estimateReadingBand(scaled);
}

function methodLabel(method: DashboardEvaluationMethod) {
  if (method === "objective_conversion") return "Objective score conversion";
  if (method === "human") return "Human reviewed";
  if (method === "combined") return "Combined practice estimate";
  return "AI-estimated practice feedback";
}

function testTypeLabel(type: TestType) {
  if (type === TestType.DIAGNOSTIC) return "Diagnostic practice";
  if (type === TestType.FULL) return "Full skills practice";
  if (type === TestType.SECTION) return "Section test";
  return "Practice test";
}

function attemptStatus(
  status: AttemptStatus,
  hasResult: boolean,
): DashboardRecentAttempt["status"] {
  if (status === AttemptStatus.IN_PROGRESS) return "in_progress";
  if (status === AttemptStatus.ABANDONED) return "abandoned";
  if (status === AttemptStatus.SCORED || hasResult) return "completed";
  return "awaiting_evaluation";
}

function submissionStatus(
  status: SubmissionStatus,
): DashboardRecentAttempt["status"] {
  if (status === SubmissionStatus.DRAFT) return "in_progress";
  if (status === SubmissionStatus.EVALUATED) return "completed";
  return "awaiting_evaluation";
}

function attemptPrimarySkill(attempt: DashboardAttemptRow) {
  const skills = new Set(attempt.test.sections.map((section) => section.skill));
  if (skills.size !== 1) return null;
  const skill = attempt.test.sections[0]?.skill;
  return skill ? skillKeys[skill] : null;
}

function attemptSkillLabel(attempt: DashboardAttemptRow) {
  const primary = attemptPrimarySkill(attempt);
  return primary ? skillLabel(primary) : "All skills";
}

function attemptStartRoute(attempt: DashboardAttemptRow) {
  if (attempt.test.type === TestType.DIAGNOSTIC)
    return `/tests/diagnostic/${attempt.test.id}`;
  if (attempt.test.type === TestType.FULL)
    return `/full-mock/${attempt.test.id}`;
  const skill = attempt.test.sections[0]?.skill;
  if (skill === SkillType.LISTENING)
    return `/tests/listening/${attempt.test.id}`;
  if (skill === SkillType.READING) return `/tests/reading/${attempt.test.id}`;
  return "/tests";
}

function attemptResultRoute(attempt: DashboardAttemptRow) {
  if (attempt.test.type === TestType.DIAGNOSTIC) {
    return getMockAttemptResultRoute("diagnostic", attempt.test.id, attempt.id);
  }
  if (attempt.test.type === TestType.FULL) {
    return getMockAttemptResultRoute("full-mock", attempt.test.id, attempt.id);
  }
  const skill = attempt.test.sections[0]?.skill;
  if (skill === SkillType.LISTENING) {
    return `/tests/listening/${attempt.test.id}/result/${attempt.id}`;
  }
  if (skill === SkillType.READING) {
    return `/tests/reading/${attempt.test.id}/result/${attempt.id}`;
  }
  return "/progress";
}

function skillActionRoute(skill: Exclude<DashboardTrendSkill, "overall">) {
  if (skill === "listening") return "/tests/listening";
  if (skill === "reading") return "/tests/reading";
  if (skill === "writing") return "/writing";
  return "/speaking/practice";
}

function skillLabel(skill: Exclude<DashboardTrendSkill, "overall">) {
  return skill.charAt(0).toUpperCase() + skill.slice(1);
}

function humanizeToken(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

function differenceInUtcDays(future: Date, now: Date) {
  const futureDay = Date.UTC(
    future.getUTCFullYear(),
    future.getUTCMonth(),
    future.getUTCDate(),
  );
  const currentDay = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  return Math.ceil((futureDay - currentDay) / 86_400_000);
}

function isSameUtcDay(left: Date, right: Date) {
  return left.toISOString().slice(0, 10) === right.toISOString().slice(0, 10);
}

function startOfUtcDay(value: Date) {
  return new Date(
    Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()),
  );
}
