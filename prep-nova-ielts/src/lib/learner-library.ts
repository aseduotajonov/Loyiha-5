import { SPEAKING_ENABLED } from "@/constants/speaking";
import {
  AttemptStatus,
  ContentStatus,
  DifficultyLevel,
  QuestionType,
  Prisma,
  SkillType,
  SubmissionStatus,
  TestType,
} from "@prisma/client";
import { toFullSkillsPracticeLabel } from "@/lib/mock-labels";
import { prisma } from "@/lib/prisma";
import { unsupportedRichMediaQuestionTypes } from "@/lib/question-capabilities";
import { getSubscriptionAccess } from "@/lib/subscription";

export type LearnerLibrarySkill =
  "Listening" | "Reading" | "Writing" | "Speaking" | "All skills";
export type LearnerLibraryScope =
  "all" | "listening" | "reading" | "writing" | "speaking" | "mock";
export type LearnerLibraryStatus =
  "not-started" | "in-progress" | "completed" | "evaluated" | "locked";
export type LearnerLibraryDifficulty =
  "Beginner" | "Intermediate" | "Advanced" | "Mixed";

export type LearnerLibraryItem = {
  id: string;
  contentId: string;
  title: string;
  description: string | null;
  skill: LearnerLibrarySkill;
  kind: "practice" | "writing" | "speaking" | "full-mock" | "diagnostic";
  category: string;
  difficulty: LearnerLibraryDifficulty;
  durationMinutes: number;
  questionCount: number | null;
  sectionCount: number | null;
  status: LearnerLibraryStatus;
  score: number | null;
  progressPercent: number | null;
  updatedAt: string | null;
  href: string;
  actionLabel: string;
  isPremium: boolean;
  tags: string[];
  journey?: {
    skill: LearnerLibrarySkill;
    durationMinutes: number | null;
    questionCount: number;
  }[];
};

export type LearnerLibraryData = {
  items: LearnerLibraryItem[];
  stats: {
    total: number;
    completed: number;
    inProgress: number;
    bestScore: number | null;
    totalMinutes: number;
  };
};

const unsupportedQuestionTypes = [
  ...unsupportedRichMediaQuestionTypes,
] as QuestionType[];

export async function getLearnerLibrary(
  userId: string,
  scope: LearnerLibraryScope = "all",
): Promise<LearnerLibraryData> {
  const includeObjective =
    scope === "all" || scope === "listening" || scope === "reading";
  const includeWriting = scope === "all" || scope === "writing";
  const includeSpeaking =
    SPEAKING_ENABLED && (scope === "all" || scope === "speaking");
  const includeMock = scope === "all" || scope === "mock";
  const objectiveSkills =
    scope === "listening"
      ? [SkillType.LISTENING]
      : scope === "reading"
        ? [SkillType.READING]
        : [SkillType.LISTENING, SkillType.READING];

  const [objectiveTests, writingTasks, speakingQuestions, mockTests, access] =
    await Promise.all([
      includeObjective
        ? prisma.test.findMany({
            where: {
              status: ContentStatus.PUBLISHED,
              type: { in: [TestType.SECTION, TestType.PRACTICE] },
              sections: {
                some: { skill: { in: objectiveSkills } },
                none: {
                  questions: {
                    some: {
                      questionType: { in: unsupportedQuestionTypes },
                      scoring: { equals: Prisma.DbNull },
                    },
                  },
                },
              },
            },
            select: {
              id: true,
              title: true,
              description: true,
              durationMinutes: true,
              isPremium: true,
              tags: true,
              createdAt: true,
              sections: {
                where: { skill: { in: objectiveSkills } },
                orderBy: { order: "asc" },
                select: {
                  skill: true,
                  durationMinutes: true,
                  questions: { select: { difficulty: true } },
                },
              },
              attempts: {
                where: { userId, status: { not: AttemptStatus.ABANDONED } },
                orderBy: { updatedAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  status: true,
                  updatedAt: true,
                  startedAt: true,
                  currentQuestionIndex: true,
                  completedAt: true,
                  result: {
                    select: {
                      bandScore: true,
                      listeningScore: true,
                      readingScore: true,
                    },
                  },
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 2000,
          })
        : Promise.resolve([]),
      includeWriting
        ? prisma.writingTask.findMany({
            where: {
              status: ContentStatus.PUBLISHED,
              section: {
                skill: SkillType.WRITING,
                test: {
                  status: ContentStatus.PUBLISHED,
                  type: { in: [TestType.SECTION, TestType.PRACTICE] },
                },
              },
            },
            select: {
              id: true,
              title: true,
              prompt: true,
              taskType: true,
              category: true,
              topic: true,
              difficulty: true,
              updatedAt: true,
              section: {
                select: {
                  durationMinutes: true,
                  test: {
                    select: {
                      durationMinutes: true,
                      isPremium: true,
                      tags: true,
                    },
                  },
                },
              },
              submissions: {
                where: { userId },
                orderBy: { updatedAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  status: true,
                  updatedAt: true,
                  timeSpentSec: true,
                  aiEvaluation: { select: { overallBand: true } },
                },
              },
            },
            orderBy: [{ taskType: "asc" }, { updatedAt: "desc" }],
            take: 200,
          })
        : Promise.resolve([]),
      includeSpeaking
        ? prisma.speakingQuestion.findMany({
            where: {
              status: ContentStatus.PUBLISHED,
              section: {
                skill: SkillType.SPEAKING,
                test: { status: ContentStatus.PUBLISHED },
              },
            },
            select: {
              id: true,
              title: true,
              prompt: true,
              topic: true,
              part: true,
              difficulty: true,
              preparationSeconds: true,
              answerSeconds: true,
              updatedAt: true,
              section: {
                select: { test: { select: { isPremium: true, tags: true } } },
              },
              submissions: {
                where: { userId },
                orderBy: { updatedAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  status: true,
                  updatedAt: true,
                  durationSec: true,
                  aiEvaluation: { select: { overallBand: true } },
                },
              },
            },
            orderBy: [{ part: "asc" }, { order: "asc" }, { updatedAt: "desc" }],
            take: 200,
          })
        : Promise.resolve([]),
      includeMock
        ? prisma.test.findMany({
            where: {
              status: ContentStatus.PUBLISHED,
              type: { in: [TestType.FULL, TestType.DIAGNOSTIC] },
              sections: {
                none: {
                  questions: {
                    some: { questionType: { in: unsupportedQuestionTypes } },
                  },
                },
              },
            },
            select: {
              id: true,
              title: true,
              description: true,
              type: true,
              durationMinutes: true,
              isPremium: true,
              tags: true,
              createdAt: true,
              sections: {
                orderBy: { order: "asc" },
                select: {
                  skill: true,
                  durationMinutes: true,
                  _count: { select: { questions: true } },
                },
              },
              attempts: {
                where: { userId, status: { not: AttemptStatus.ABANDONED } },
                orderBy: { updatedAt: "desc" },
                take: 1,
                select: {
                  id: true,
                  status: true,
                  updatedAt: true,
                  startedAt: true,
                  currentQuestionIndex: true,
                  completedAt: true,
                  result: { select: { bandScore: true } },
                },
              },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          })
        : Promise.resolve([]),
      includeMock ? getSubscriptionAccess(userId) : Promise.resolve(null),
    ]);

  const objectiveItems = objectiveTests.flatMap<LearnerLibraryItem>((test) => {
    const section = test.sections[0];
    if (!section) return [];
    const questions = test.sections.flatMap(
      (testSection) => testSection.questions,
    );
    const skill =
      section.skill === SkillType.LISTENING ? "Listening" : "Reading";
    const attempt = test.attempts[0];
    const completed =
      Boolean(attempt?.result) || attempt?.status === AttemptStatus.SCORED;
    const status: LearnerLibraryStatus =
      attempt?.status === AttemptStatus.IN_PROGRESS
        ? "in-progress"
        : completed
          ? "completed"
          : "not-started";
    const score =
      skill === "Listening"
        ? (attempt?.result?.listeningScore ??
          attempt?.result?.bandScore ??
          null)
        : (attempt?.result?.readingScore ?? attempt?.result?.bandScore ?? null);
    const duration =
      test.durationMinutes ??
      section.durationMinutes ??
      (skill === "Listening" ? 30 : 60);
    const title = test.title;
    const resultHref = attempt?.id
      ? `/tests/${skill.toLowerCase()}/${test.id}/review/${attempt.id}`
      : `/tests/${skill.toLowerCase()}/${test.id}`;

    return [
      {
        id: `${skill.toLowerCase()}:${test.id}`,
        contentId: test.id,
        title,
        description: test.description,
        skill,
        kind: "practice",
        category: test.tags[1] || "Practice test",
        difficulty: resolveDifficulty(
          questions.map((question) => question.difficulty),
        ),
        durationMinutes: duration,
        questionCount: questions.length,
        sectionCount: test.sections.length,
        status,
        score,
        progressPercent:
          status === "in-progress" && questions.length
            ? Math.min(
                Math.round(
                  (attempt.currentQuestionIndex / questions.length) * 100,
                ),
                100,
              )
            : completed
              ? 100
              : null,
        updatedAt: attempt?.updatedAt.toISOString() ?? null,
        href: completed
          ? resultHref
          : `/tests/${skill.toLowerCase()}/${test.id}`,
        actionLabel:
          status === "in-progress"
            ? "Continue test"
            : completed
              ? "Review results"
              : "Start test",
        isPremium: test.isPremium,
        tags: test.tags,
      },
    ];
  });

  const writingItems = writingTasks.map<LearnerLibraryItem>((task) => {
    const submission = task.submissions[0];
    const evaluated =
      submission?.status === SubmissionStatus.EVALUATED ||
      Boolean(submission?.aiEvaluation);
    const inProgress = submission?.status === SubmissionStatus.DRAFT;
    const status: LearnerLibraryStatus = evaluated
      ? "evaluated"
      : inProgress
        ? "in-progress"
        : submission
          ? "completed"
          : "not-started";
    const workspace =
      task.taskType === "TASK_1" ? "/writing/task-1" : "/writing/task-2";
    const href =
      evaluated || (submission && !inProgress)
        ? `/writing/submissions/${submission.id}`
        : `${workspace}?taskId=${encodeURIComponent(task.id)}`;
    return {
      id: `writing:${task.id}`,
      contentId: task.id,
      title:
        task.title?.trim() ||
        (task.taskType === "TASK_1" ? "Writing Task 1" : "Writing Task 2"),
      description: trimText(task.topic || task.prompt),
      skill: "Writing",
      kind: "writing",
      category: task.taskType === "TASK_1" ? "Task 1" : "Task 2",
      difficulty: resolveDifficulty([task.difficulty]),
      durationMinutes:
        task.section.durationMinutes ??
        task.section.test.durationMinutes ??
        (task.taskType === "TASK_1" ? 20 : 40),
      questionCount: 1,
      sectionCount: 1,
      status,
      score: submission?.aiEvaluation?.overallBand ?? null,
      progressPercent: evaluated || status === "completed" ? 100 : null,
      updatedAt: submission?.updatedAt.toISOString() ?? null,
      href,
      actionLabel: inProgress
        ? "Continue task"
        : evaluated
          ? "Review feedback"
          : submission
            ? "Review submission"
            : "Start task",
      isPremium: task.section.test.isPremium,
      tags: [task.category, task.topic, ...task.section.test.tags].filter(
        (value): value is string => Boolean(value),
      ),
    };
  });

  const speakingItems = speakingQuestions.map<LearnerLibraryItem>(
    (question) => {
      const submission = question.submissions[0];
      const evaluated =
        submission?.status === SubmissionStatus.EVALUATED ||
        Boolean(submission?.aiEvaluation);
      const status: LearnerLibraryStatus = evaluated
        ? "evaluated"
        : submission
          ? "completed"
          : "not-started";
      return {
        id: `speaking:${question.id}`,
        contentId: question.id,
        title: question.title?.trim() || `Speaking Part ${question.part}`,
        description: trimText(question.topic || question.prompt),
        skill: "Speaking",
        kind: "speaking",
        category: `Part ${question.part}`,
        difficulty: resolveDifficulty([question.difficulty]),
        durationMinutes: Math.max(
          1,
          Math.ceil(
            ((question.preparationSeconds ?? 0) +
              (question.answerSeconds ?? 0)) /
              60,
          ),
        ),
        questionCount: 1,
        sectionCount: 1,
        status,
        score: submission?.aiEvaluation?.overallBand ?? null,
        progressPercent: evaluated || status === "completed" ? 100 : null,
        updatedAt: submission?.updatedAt.toISOString() ?? null,
        href: submission
          ? `/speaking/result/${submission.id}`
          : `/speaking/practice?questionId=${encodeURIComponent(question.id)}`,
        actionLabel: evaluated
          ? "Review feedback"
          : submission
            ? "Review answer"
            : "Start session",
        isPremium: question.section.test.isPremium,
        tags: [question.topic, ...question.section.test.tags].filter(
          (value): value is string => Boolean(value),
        ),
      };
    },
  );

  const mockItems = mockTests.map<LearnerLibraryItem>((test) => {
    // Paused Speaking sections are hidden from the mock's journey and timing.
    const sections = SPEAKING_ENABLED
      ? test.sections
      : test.sections.filter((section) => section.skill !== SkillType.SPEAKING);
    const speakingRemoved = sections.length !== test.sections.length;
    const attempt = test.attempts[0];
    const locked =
      test.type === TestType.FULL &&
      test.isPremium &&
      !(access?.entitlements.fullMockTests ?? false);
    const completed =
      Boolean(attempt?.result) || attempt?.status === AttemptStatus.SCORED;
    const inProgress = attempt?.status === AttemptStatus.IN_PROGRESS;
    const isDiagnostic = test.type === TestType.DIAGNOSTIC;
    const status: LearnerLibraryStatus = locked
      ? "locked"
      : inProgress
        ? "in-progress"
        : completed
          ? "completed"
          : "not-started";
    const base = isDiagnostic ? "/tests/diagnostic" : "/full-mock";
    const href = locked
      ? "/pricing?required=fullMockTests"
      : completed
        ? `${base}/${test.id}/result${!isDiagnostic && attempt?.id ? `?attemptId=${encodeURIComponent(attempt.id)}` : ""}`
        : `${base}/${test.id}`;
    const questionCount = sections.reduce(
      (sum, section) => sum + section._count.questions,
      0,
    );
    return {
      id: `${isDiagnostic ? "diagnostic" : "mock"}:${test.id}`,
      contentId: test.id,
      title: isDiagnostic ? test.title : toFullSkillsPracticeLabel(test.title),
      description: test.description
        ? isDiagnostic
          ? test.description
          : toFullSkillsPracticeLabel(test.description)
        : null,
      skill: "All skills",
      kind: isDiagnostic ? "diagnostic" : "full-mock",
      category: isDiagnostic ? "Diagnostic" : "Full skills",
      difficulty: "Mixed",
      durationMinutes:
        (speakingRemoved ? null : test.durationMinutes) ??
        sections.reduce(
          (sum, section) => sum + (section.durationMinutes ?? 0),
          0,
        ),
      questionCount: questionCount || null,
      sectionCount: sections.length,
      status,
      score: attempt?.result?.bandScore ?? null,
      progressPercent:
        inProgress && sections.length
          ? Math.min(
              Math.round(
                (attempt.currentQuestionIndex / sections.length) * 100,
              ),
              100,
            )
          : completed
            ? 100
            : null,
      updatedAt: attempt?.updatedAt.toISOString() ?? null,
      href,
      actionLabel: locked
        ? "Upgrade to start"
        : inProgress
          ? "Continue"
          : completed
            ? "Review results"
            : isDiagnostic
              ? "Start diagnostic"
              : "Start practice",
      isPremium: test.isPremium,
      tags: test.tags,
      journey: sections.map((section) => ({
        skill:
          `${section.skill.slice(0, 1)}${section.skill.slice(1).toLowerCase()}` as LearnerLibrarySkill,
        durationMinutes: section.durationMinutes,
        questionCount: section._count.questions,
      })),
    };
  });

  const items = [
    ...objectiveItems,
    ...writingItems,
    ...speakingItems,
    ...mockItems,
  ];
  const finished = items.filter(
    (item) => item.status === "completed" || item.status === "evaluated",
  );
  const scores = items.flatMap((item) =>
    item.score == null ? [] : [item.score],
  );
  const totalMinutes = items.reduce((sum, item) => {
    if (
      !item.updatedAt ||
      (item.status !== "completed" && item.status !== "evaluated")
    )
      return sum;
    return sum + item.durationMinutes;
  }, 0);

  return {
    items,
    stats: {
      total: items.length,
      completed: finished.length,
      inProgress: items.filter((item) => item.status === "in-progress").length,
      bestScore: scores.length ? Math.max(...scores) : null,
      totalMinutes,
    },
  };
}

export function filterLearnerLibrary(
  items: LearnerLibraryItem[],
  skill: LearnerLibrarySkill,
) {
  return items.filter((item) => item.skill === skill);
}

function resolveDifficulty(
  values: DifficultyLevel[],
): LearnerLibraryDifficulty {
  const unique = new Set(values);
  if (!unique.size || unique.size > 1) return "Mixed";
  const value = values[0];
  if (value === DifficultyLevel.EASY) return "Beginner";
  if (value === DifficultyLevel.HARD) return "Advanced";
  return "Intermediate";
}

function trimText(value: string) {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length > 150
    ? `${normalized.slice(0, 147)}...`
    : normalized;
}
