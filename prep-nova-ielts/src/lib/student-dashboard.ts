import { Prisma, SkillType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export const skillLabels: Record<SkillType, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

const progressAttemptSelect = {
  id: true,
  testId: true,
  status: true,
  startedAt: true,
  completedAt: true,
  test: {
    select: {
      title: true,
      type: true,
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
      strongAreas: true,
      weakAreas: true,
      summary: true,
    },
  },
  writingSubmissions: {
    select: {
      id: true,
      writingTask: { select: { taskType: true } },
      aiEvaluation: { select: { overallBand: true, criteria: true } },
    },
    orderBy: { updatedAt: "desc" as const },
  },
  speakingSubmissions: {
    select: {
      id: true,
      aiEvaluation: { select: { criteria: true } },
    },
    orderBy: { updatedAt: "desc" as const },
  },
} satisfies Prisma.AttemptSelect;

export type SkillProgress = {
  skill: SkillType;
  label: string;
  accuracy: number | null;
  answered: number;
  correct: number;
  latestBand: number | null;
};

export async function getStudentProfile(userId: string) {
  return prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { profile: true },
  });
}

export async function getStudentProgress(userId: string) {
  const attempts = await prisma.attempt.findMany({
    where: { userId },
    select: progressAttemptSelect,
    orderBy: { startedAt: "desc" },
    take: 30,
  });

  return { attempts };
}

export async function getStudentStudyPlan(userId: string) {
  return prisma.studyPlan.findFirst({
    where: { userId, isActive: true },
    include: {
      dailyTasks: {
        orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getStudentVocabulary(userId: string) {
  return prisma.vocabularyItem.findMany({
    where: { userId },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
  });
}

export async function getStudentMistakes(userId: string) {
  return prisma.mistakeItem.findMany({
    where: { userId },
    include: {
      question: {
        include: {
          section: true,
        },
      },
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
  });
}
