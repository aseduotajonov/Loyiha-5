import { MistakeStatus, Prisma, SkillType, StudyTaskType, TaskStatus } from "@prisma/client";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { prisma } from "@/lib/prisma";

// While Speaking is closed, plans neither focus on it nor schedule it.
const skillOrder: SkillType[] = [
  SkillType.LISTENING,
  SkillType.READING,
  SkillType.WRITING,
  ...(SPEAKING_ENABLED ? [SkillType.SPEAKING] : []),
];

const skillLabels: Record<SkillType, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

type StudySignals = Awaited<ReturnType<typeof collectStudySignals>>;

export async function getActiveLearningPlan(userId: string) {
  return prisma.studyPlan.findFirst({
    where: { userId, isActive: true },
    include: {
      weeklyGoals: { orderBy: { weekNumber: "asc" } },
      dailyTasks: {
        // Plans made before Speaking closed may still hold Speaking tasks.
        where: SPEAKING_ENABLED ? undefined : { taskType: { not: StudyTaskType.SPEAKING } },
        orderBy: [{ dueDate: "asc" }, { order: "asc" }],
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getStudyPlanPreview(userId: string) {
  const signals = await collectStudySignals(userId);
  return summarizeSignals(signals);
}

export async function generatePersonalizedStudyPlan(userId: string) {
  const signals = await collectStudySignals(userId);
  const summary = summarizeSignals(signals);
  const startDate = startOfDay(new Date());
  const horizonDays = getPlanHorizonDays(signals.user.profile?.examDate ?? null, startDate);
  const endDate = addDays(startDate, horizonDays - 1);
  const weeklyGoals = buildWeeklyGoals(summary, startDate, horizonDays);
  const { tasks, mockDates } = buildDailyTasks(summary, startDate, horizonDays);
  const writingProblems = extractEvaluationSignals(signals.writingEvaluations, "mainProblems");
  const speakingProblems = extractEvaluationSignals(signals.speakingEvaluations, "mainProblems");

  return prisma.$transaction(async (tx) => {
    await tx.studyPlan.updateMany({
      where: { userId, isActive: true },
      data: { isActive: false },
    });

    return tx.studyPlan.create({
      data: {
        userId,
        title: `${Math.ceil(horizonDays / 7)}-week personalized IELTS plan`,
        currentBand: summary.currentBand,
        targetBand: summary.targetBand,
        dailyStudyMinutes: summary.dailyStudyMinutes,
        weakSkills: summary.weakSkills,
        mockTestSchedule: mockDates.length
          ? `Complete timed mock practice on ${mockDates.map(formatDateLabel).join(", ")}. Review every mistake within 24 hours.`
          : "Complete one diagnostic test during this plan and review every mistake within 24 hours.",
        vocabularyPlan: `Review due flashcards daily and add ${summary.vocabularyWordsPerWeek} topic words each week from mistakes and practice passages.`,
        writingPlan: `Complete at least one timed Writing task each week. ${writingProblems.length ? `Prioritize: ${writingProblems.join("; ")}.` : "Use feedback to track grammar, cohesion, and repeated vocabulary."}`,
        speakingPlan: !SPEAKING_ENABLED ? null : `Record at least one Speaking answer each week. ${speakingProblems.length ? `Prioritize: ${speakingProblems.join("; ")}.` : "Retry weak answers after reviewing fluency, relevance, and repetition feedback."}`,
        generationContext: toJson({
          currentBand: summary.currentBand,
          targetBand: summary.targetBand,
          examDate: signals.user.profile?.examDate,
          dailyStudyMinutes: summary.dailyStudyMinutes,
          weakSkills: summary.weakSkills,
          attemptCount: signals.attempts.length,
          mistakeCounts: summary.mistakeCounts,
          recentTestBands: signals.attempts
            .map((attempt) => attempt.result?.bandScore)
            .filter((band): band is number => band != null)
            .slice(0, 5),
          writingBands: signals.writingEvaluations
            .map((evaluation) => evaluation.overallBand)
            .filter((band): band is number => band != null),
          speakingBands: signals.speakingEvaluations
            .map((evaluation) => evaluation.overallBand)
            .filter((band): band is number => band != null),
        }),
        startDate,
        endDate,
        generatedAt: new Date(),
        isActive: true,
        weeklyGoals: { create: weeklyGoals },
        dailyTasks: { create: tasks },
      },
      include: {
        weeklyGoals: { orderBy: { weekNumber: "asc" } },
        dailyTasks: { orderBy: [{ dueDate: "asc" }, { order: "asc" }] },
      },
    });
  });
}

export async function updateLearningTaskStatus(userId: string, taskId: string, status: TaskStatus) {
  const task = await prisma.dailyTask.findFirst({
    where: { id: taskId, studyPlan: { userId } },
    include: { studyPlan: true },
  });

  if (!task) return null;

  const updated = await prisma.dailyTask.update({
    where: { id: task.id },
    data: {
      status,
      completedAt: status === TaskStatus.DONE ? new Date() : null,
    },
  });

  if (task.weekNumber) {
    const weekTasks = await prisma.dailyTask.findMany({
      where: { studyPlanId: task.studyPlanId, weekNumber: task.weekNumber },
      select: { status: true },
    });
    const completed = weekTasks.every(
      (item) => item.status === TaskStatus.DONE || item.status === TaskStatus.SKIPPED,
    );
    const started = weekTasks.some((item) => item.status !== TaskStatus.PENDING);

    await prisma.weeklyGoal.updateMany({
      where: { studyPlanId: task.studyPlanId, weekNumber: task.weekNumber },
      data: {
        status: completed ? TaskStatus.DONE : started ? TaskStatus.IN_PROGRESS : TaskStatus.PENDING,
      },
    });
  }

  return updated;
}

async function collectStudySignals(userId: string) {
  const [user, attempts, mistakes, writingEvaluations, speakingEvaluations] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true } }),
    prisma.attempt.findMany({
      where: { userId, status: "SCORED" },
      include: {
        result: true,
        answers: { include: { question: { include: { section: true } } } },
      },
      orderBy: { completedAt: "desc" },
      take: 30,
    }),
    prisma.mistakeItem.findMany({
      where: { userId, status: { not: MistakeStatus.RESOLVED } },
      select: { skill: true },
    }),
    prisma.aIEvaluation.findMany({
      where: { userId, writingSubmissionId: { not: null } },
      select: { overallBand: true, criteria: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.aIEvaluation.findMany({
      where: { userId, speakingSubmissionId: { not: null } },
      select: { overallBand: true, criteria: true, createdAt: true },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  return { user, attempts, mistakes, writingEvaluations, speakingEvaluations };
}

function summarizeSignals(signals: StudySignals) {
  const profile = signals.user.profile;
  const latestTestBand = signals.attempts.find((attempt) => attempt.result?.bandScore != null)
    ?.result?.bandScore;
  const evaluationBands = [...signals.writingEvaluations, ...signals.speakingEvaluations]
    .map((evaluation) => evaluation.overallBand)
    .filter((band): band is number => band != null);
  const currentBand =
    latestTestBand ?? average(evaluationBands) ?? profile?.currentIeltsLevel ?? 5.5;
  const targetBand = profile?.targetBand ?? Math.min(currentBand + 1, 9);
  const dailyStudyMinutes = clamp(profile?.studyTimePerDay ?? 60, 20, 180);
  const weaknessScores = new Map<SkillType, number>(skillOrder.map((skill) => [skill, 0]));
  const mistakeCounts: Record<SkillType, number> = {
    LISTENING: 0,
    READING: 0,
    WRITING: 0,
    SPEAKING: 0,
  };

  if (profile?.weakestSkill && skillOrder.includes(profile.weakestSkill)) {
    weaknessScores.set(profile.weakestSkill, 6);
  }

  for (const mistake of signals.mistakes) {
    if (!mistake.skill || !skillOrder.includes(mistake.skill)) continue;
    mistakeCounts[mistake.skill] += 1;
    weaknessScores.set(
      mistake.skill,
      (weaknessScores.get(mistake.skill) ?? 0) + Math.min(mistakeCounts[mistake.skill], 5),
    );
  }

  for (const skill of skillOrder) {
    const answers = signals.attempts.flatMap((attempt) =>
      attempt.answers.filter(
        (answer) => answer.question.section.skill === skill && answer.isCorrect != null,
      ),
    );
    if (!answers.length) continue;
    const accuracy = answers.filter((answer) => answer.isCorrect).length / answers.length;
    weaknessScores.set(skill, (weaknessScores.get(skill) ?? 0) + (1 - accuracy) * 8);
  }

  addEvaluationWeakness(
    weaknessScores,
    SkillType.WRITING,
    signals.writingEvaluations.map((item) => item.overallBand),
    targetBand,
  );
  if (SPEAKING_ENABLED) addEvaluationWeakness(
    weaknessScores,
    SkillType.SPEAKING,
    signals.speakingEvaluations.map((item) => item.overallBand),
    targetBand,
  );

  const weakSkills = [...weaknessScores.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([skill]) => skill)
    .slice(0, 3);

  return {
    currentBand: roundBand(currentBand),
    targetBand: roundBand(targetBand),
    dailyStudyMinutes,
    weakSkills,
    mistakeCounts,
    vocabularyWordsPerWeek: dailyStudyMinutes >= 60 ? 12 : 8,
    examDate: profile?.examDate ?? null,
    attemptCount: signals.attempts.length,
    writingEvaluationCount: signals.writingEvaluations.length,
    speakingEvaluationCount: signals.speakingEvaluations.length,
  };
}

function buildWeeklyGoals(
  summary: ReturnType<typeof summarizeSignals>,
  startDate: Date,
  horizonDays: number,
) {
  const weekCount = Math.ceil(horizonDays / 7);

  return Array.from({ length: weekCount }, (_, index) => {
    const weekNumber = index + 1;
    const focus = summary.weakSkills[index % summary.weakSkills.length];
    const dueDate = addDays(startDate, Math.min(weekNumber * 7 - 1, horizonDays - 1));

    return {
      weekNumber,
      title: `Week ${weekNumber}: ${skillLabels[focus]} focus`,
      description: `Build ${skillLabels[focus].toLowerCase()} accuracy while maintaining ${[
        ...skillOrder.filter((skill) => skill !== focus).map((skill) => skillLabels[skill]),
        "vocabulary review",
      ].join(", ")}, and mistake correction.`,
      target: `Complete at least 6 scheduled tasks, learn ${summary.vocabularyWordsPerWeek} words, and resolve 3 mistakes.`,
      skill: focus,
      dueDate,
    };
  });
}

function buildDailyTasks(
  summary: ReturnType<typeof summarizeSignals>,
  startDate: Date,
  horizonDays: number,
) {
  const tasks: Prisma.DailyTaskCreateWithoutStudyPlanInput[] = [];
  const mockDates: Date[] = [];
  const vocabularyMinutes = clamp(Math.round(summary.dailyStudyMinutes * 0.2), 10, 20);
  const primaryMinutes = Math.max(summary.dailyStudyMinutes - vocabularyMinutes, 15);

  for (let dayIndex = 0; dayIndex < horizonDays; dayIndex += 1) {
    const dueDate = addDays(startDate, dayIndex);
    const weekNumber = Math.floor(dayIndex / 7) + 1;
    const scheduleIndex = dayIndex % 7;
    const primarySkill = summary.weakSkills[(weekNumber - 1) % summary.weakSkills.length];
    const secondarySkill = summary.weakSkills[weekNumber % summary.weakSkills.length];
    const primary = createPrimaryTask({
      scheduleIndex,
      weekNumber,
      dueDate,
      primarySkill,
      secondarySkill,
      durationMinutes: scheduleIndex === 1 ? summary.dailyStudyMinutes : primaryMinutes,
      mistakeCount: summary.mistakeCounts[primarySkill],
    });

    if (primary.taskType === StudyTaskType.MOCK_TEST) mockDates.push(dueDate);
    tasks.push({ ...primary, order: dayIndex * 10 + 1 });

    if (primary.taskType !== StudyTaskType.VOCABULARY) {
      tasks.push({
        title: "Vocabulary review",
        description: `Review due flashcards and save one useful ${skillLabels[primarySkill].toLowerCase()} word.`,
        taskType: StudyTaskType.VOCABULARY,
        weekNumber,
        order: dayIndex * 10 + 2,
        actionUrl: "/vocabulary?mode=review",
        dueDate,
        durationMinutes: vocabularyMinutes,
        metadata: toJson({ source: "personalized-plan", focusSkill: primarySkill }),
      });
    }
  }

  if (!mockDates.length && tasks.length) {
    const finalDate = addDays(startDate, horizonDays - 1);
    mockDates.push(finalDate);
  }

  return { tasks, mockDates };
}

function createPrimaryTask(input: {
  scheduleIndex: number;
  weekNumber: number;
  dueDate: Date;
  primarySkill: SkillType;
  secondarySkill: SkillType;
  durationMinutes: number;
  mistakeCount: number;
}): Prisma.DailyTaskCreateWithoutStudyPlanInput {
  const common = {
    weekNumber: input.weekNumber,
    dueDate: input.dueDate,
    durationMinutes: input.durationMinutes,
  };

  if (input.scheduleIndex === 1) {
    return {
      ...common,
      title: "Build this week's IELTS vocabulary",
      description: "Add topic words from recent mistakes, then complete a flashcard review round.",
      taskType: StudyTaskType.VOCABULARY,
      actionUrl: "/vocabulary",
    };
  }

  if (input.scheduleIndex === 2) {
    return {
      ...common,
      title: "Timed Writing practice",
      description:
        "Complete a Writing task and turn grammar or repetition feedback into mistake notes.",
      skill: SkillType.WRITING,
      taskType: StudyTaskType.WRITING,
      actionUrl: "/writing",
    };
  }

  if (input.scheduleIndex === 4 && SPEAKING_ENABLED) {
    return {
      ...common,
      title: "Recorded Speaking practice",
      description: "Record one answer, review the transcript, and retry the weakest part.",
      skill: SkillType.SPEAKING,
      taskType: StudyTaskType.SPEAKING,
      actionUrl: "/speaking/practice",
    };
  }

  if (input.scheduleIndex === 5 && input.weekNumber % 2 === 1) {
    return {
      ...common,
      title: "Timed mock test checkpoint",
      description: "Complete timed practice, then review every incorrect answer while it is fresh.",
      taskType: StudyTaskType.MOCK_TEST,
      actionUrl: "/tests",
    };
  }

  if (input.scheduleIndex === 6) {
    return {
      ...common,
      title: "Weekly mistake review",
      description:
        "Retry unresolved mistakes and mark items resolved only after explaining the correction.",
      taskType: StudyTaskType.REVIEW,
      actionUrl: "/mistakes",
    };
  }

  const skill = input.scheduleIndex === 3 ? input.secondarySkill : input.primarySkill;
  return {
    ...common,
    title: `${skillLabels[skill]} focused practice`,
    description: input.mistakeCount
      ? `Complete targeted practice and revisit ${Math.min(input.mistakeCount, 3)} open ${skillLabels[skill].toLowerCase()} mistakes.`
      : `Complete targeted ${skillLabels[skill].toLowerCase()} practice and save any new mistakes.`,
    skill,
    taskType: StudyTaskType.PRACTICE,
    actionUrl: skillPracticeUrl(skill),
  };
}

function extractEvaluationSignals(
  evaluations: Array<{ criteria: Prisma.JsonValue | null }>,
  key: string,
) {
  const signals: string[] = [];

  for (const evaluation of evaluations) {
    if (!evaluation.criteria || Array.isArray(evaluation.criteria)) continue;
    const value = (evaluation.criteria as Record<string, unknown>)[key];
    if (!Array.isArray(value)) continue;
    for (const item of value) {
      if (typeof item === "string" && item.trim()) signals.push(item.trim());
    }
  }

  return [...new Set(signals)].slice(0, 2);
}

function addEvaluationWeakness(
  scores: Map<SkillType, number>,
  skill: SkillType,
  values: Array<number | null>,
  targetBand: number,
) {
  const bands = values.filter((value): value is number => value != null);
  const band = average(bands);
  if (band == null) return;
  scores.set(skill, (scores.get(skill) ?? 0) + Math.max(targetBand - band, 0) * 3);
}

function skillPracticeUrl(skill: SkillType) {
  if (skill === SkillType.LISTENING) return "/tests/listening";
  if (skill === SkillType.READING) return "/tests/reading";
  if (skill === SkillType.WRITING) return "/writing";
  return "/speaking/practice";
}

function getPlanHorizonDays(examDate: Date | null, startDate: Date) {
  if (!examDate) return 28;
  const days = Math.ceil((startOfDay(examDate).getTime() - startDate.getTime()) / 86_400_000);
  return clamp(days > 0 ? days : 7, 7, 56);
}

function average(values: number[]) {
  if (!values.length) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function roundBand(value: number) {
  return Math.round(value * 2) / 2;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function startOfDay(value: Date) {
  const date = new Date(value);
  date.setHours(12, 0, 0, 0);
  return date;
}

function addDays(value: Date, days: number) {
  const date = new Date(value);
  date.setDate(date.getDate() + days);
  return date;
}

function formatDateLabel(value: Date) {
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(value);
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
