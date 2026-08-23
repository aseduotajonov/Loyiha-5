import { MistakeSource, MistakeStatus, Prisma, SkillType, WritingTaskType } from "@prisma/client";
import { prisma } from "@/lib/prisma";

type WritingMistakeEvaluation = {
  estimatedBand: number;
  mainProblems: string[];
  grammarCorrections: string[];
  vocabularySuggestions: string[];
  improvedVersion: string;
};

type SpeakingMistakeEvaluation = {
  estimatedBand: number;
  repetition: string[];
  mainProblems: string[];
  suggestedBetterAnswer: string;
  nextPracticeRecommendation: string;
  assessmentBasis: string;
};

type MistakeUpsert = {
  fingerprint: string;
  data: Omit<Prisma.MistakeItemUncheckedCreateInput, "fingerprint">;
};

export async function getLearningMistakes(userId: string) {
  return prisma.mistakeItem.findMany({
    where: { userId },
    include: {
      question: {
        include: {
          section: { include: { test: true } },
        },
      },
    },
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
  });
}

export async function updateMistakeStatus(
  userId: string,
  mistakeId: string,
  status: MistakeStatus,
) {
  const mistake = await prisma.mistakeItem.findFirst({
    where: { id: mistakeId, userId },
    select: { id: true },
  });

  if (!mistake) return null;
  return prisma.mistakeItem.update({ where: { id: mistake.id }, data: { status } });
}

export async function saveWritingEvaluationMistakes(input: {
  userId: string;
  submissionId: string;
  writingTaskId: string;
  taskType: WritingTaskType;
  taskTitle: string;
  prompt: string;
  content: string;
  evaluation: WritingMistakeEvaluation;
}) {
  const retryUrl =
    input.taskType === WritingTaskType.TASK_1
      ? `/writing/task-1?taskId=${input.writingTaskId}`
      : `/writing/task-2?taskId=${input.writingTaskId}`;
  const mistakes: MistakeUpsert[] = input.evaluation.grammarCorrections
    .filter(Boolean)
    .slice(0, 3)
    .map((correction, index) => ({
      fingerprint: `WRITING:${input.submissionId}:GRAMMAR:${index}`,
      data: {
        userId: input.userId,
        skill: SkillType.WRITING,
        source: MistakeSource.WRITING,
        sourceId: input.submissionId,
        category: "Grammar",
        questionType:
          input.taskType === WritingTaskType.TASK_1 ? "Writing Task 1" : "Writing Task 2",
        questionText: input.prompt,
        note: correction,
        userAnswer: clip(input.content, 3000),
        correctAnswer: input.evaluation.improvedVersion
          ? clip(input.evaluation.improvedVersion, 3000)
          : null,
        explanation:
          input.evaluation.mainProblems[index] ?? input.evaluation.mainProblems[0] ?? null,
        correction,
        retryUrl,
        metadata: toJson({
          writingTaskId: input.writingTaskId,
          taskTitle: input.taskTitle,
          estimatedBand: input.evaluation.estimatedBand,
        }),
        status: MistakeStatus.OPEN,
      },
    }));

  for (const [index, repeated] of findRepeatedVocabulary(input.content).entries()) {
    mistakes.push({
      fingerprint: `WRITING:${input.submissionId}:REPETITION:${repeated.word}`,
      data: {
        userId: input.userId,
        skill: SkillType.WRITING,
        source: MistakeSource.WRITING,
        sourceId: input.submissionId,
        category: "Repeated vocabulary",
        questionType:
          input.taskType === WritingTaskType.TASK_1 ? "Writing Task 1" : "Writing Task 2",
        questionText: input.prompt,
        note: `The word "${repeated.word}" appears ${repeated.count} times in this response.`,
        userAnswer: clip(input.content, 3000),
        correctAnswer: input.evaluation.vocabularySuggestions[index] ?? null,
        explanation: "Repeated general vocabulary can limit lexical-resource performance.",
        correction:
          input.evaluation.vocabularySuggestions[index] ??
          "Replace repeated wording with precise topic-specific alternatives where appropriate.",
        retryUrl,
        metadata: toJson({
          writingTaskId: input.writingTaskId,
          repeatedWord: repeated.word,
          count: repeated.count,
        }),
        status: MistakeStatus.OPEN,
      },
    });
  }

  await upsertMistakes(input.userId, mistakes);
}

export async function saveSpeakingEvaluationMistakes(input: {
  userId: string;
  submissionId: string;
  speakingQuestionId: string;
  part: number;
  questionTitle: string;
  prompt: string;
  transcript: string;
  evaluation: SpeakingMistakeEvaluation;
}) {
  const targetBand =
    (
      await prisma.profile.findUnique({
        where: { userId: input.userId },
        select: { targetBand: true },
      })
    )?.targetBand ?? 6.5;
  const retryUrl = `/speaking/practice?questionId=${input.speakingQuestionId}`;
  const mistakes: MistakeUpsert[] = [];

  if (input.evaluation.estimatedBand < targetBand || input.evaluation.mainProblems.length) {
    mistakes.push({
      fingerprint: `SPEAKING:${input.submissionId}:WEAK_ANSWER`,
      data: {
        userId: input.userId,
        skill: SkillType.SPEAKING,
        source: MistakeSource.SPEAKING,
        sourceId: input.submissionId,
        category: "Weak speaking answer",
        questionType: `Speaking Part ${input.part}`,
        questionText: input.prompt,
        note:
          input.evaluation.mainProblems[0] ??
          `Estimated band ${input.evaluation.estimatedBand.toFixed(1)} is below the target band ${targetBand.toFixed(1)}.`,
        userAnswer: clip(input.transcript, 3000),
        correctAnswer: clip(input.evaluation.suggestedBetterAnswer, 3000),
        explanation: input.evaluation.assessmentBasis,
        correction: input.evaluation.nextPracticeRecommendation,
        retryUrl,
        metadata: toJson({
          speakingQuestionId: input.speakingQuestionId,
          questionTitle: input.questionTitle,
          estimatedBand: input.evaluation.estimatedBand,
          targetBand,
        }),
        status: MistakeStatus.OPEN,
      },
    });
  }

  input.evaluation.repetition
    .filter((item) => item && !item.toLowerCase().startsWith("no strong"))
    .slice(0, 3)
    .forEach((item, index) => {
      mistakes.push({
        fingerprint: `SPEAKING:${input.submissionId}:REPETITION:${index}`,
        data: {
          userId: input.userId,
          skill: SkillType.SPEAKING,
          source: MistakeSource.SPEAKING,
          sourceId: input.submissionId,
          category: "Repeated vocabulary",
          questionType: `Speaking Part ${input.part}`,
          questionText: input.prompt,
          note: item,
          userAnswer: clip(input.transcript, 3000),
          correctAnswer: clip(input.evaluation.suggestedBetterAnswer, 3000),
          explanation: "Repetition can reduce lexical flexibility and fluency.",
          correction: input.evaluation.nextPracticeRecommendation,
          retryUrl,
          metadata: toJson({ speakingQuestionId: input.speakingQuestionId }),
          status: MistakeStatus.OPEN,
        },
      });
    });

  await upsertMistakes(input.userId, mistakes);
}

async function upsertMistakes(userId: string, mistakes: MistakeUpsert[]) {
  if (!mistakes.length) return;

  await prisma.$transaction(
    mistakes.map((mistake) =>
      prisma.mistakeItem.upsert({
        where: { userId_fingerprint: { userId, fingerprint: mistake.fingerprint } },
        update: { ...mistake.data, fingerprint: mistake.fingerprint, updatedAt: new Date() },
        create: { ...mistake.data, fingerprint: mistake.fingerprint },
      }),
    ),
  );
}

function findRepeatedVocabulary(content: string) {
  const words = content.toLowerCase().match(/[a-z']+/g) ?? [];
  const ignored = new Set([
    "about",
    "after",
    "also",
    "because",
    "could",
    "from",
    "have",
    "into",
    "more",
    "people",
    "that",
    "their",
    "there",
    "these",
    "they",
    "this",
    "which",
    "with",
    "would",
  ]);
  const counts = new Map<string, number>();

  for (const word of words) {
    if (word.length < 4 || ignored.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .filter(([, count]) => count >= 4)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([word, count]) => ({ word, count }));
}

function clip(value: string, limit: number) {
  if (value.length <= limit) return value;
  return `${value.slice(0, limit - 3)}...`;
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
