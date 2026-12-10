import { checkIeltsAnswer } from "@/lib/ielts/answers";
import { scoringMetadata } from "@/lib/ielts/student";
import { documentSchema } from "@/lib/ielts/model";
import { validateDocument } from "@/lib/ielts/validation";
import {
  AttemptStatus,
  ContentStatus,
  MistakeSource,
  MistakeStatus,
  Prisma,
  QuestionType,
  SkillType,
  TestType,
} from "@prisma/client";
import { getChangedPracticeAnswerWrites } from "@/lib/practice-answer-writes";
import { prisma } from "@/lib/prisma";
import {
  QuestionCapabilityError,
  unsupportedRichMediaQuestionTypes,
} from "@/lib/question-capabilities";
import type { listeningTestSchema } from "@/lib/validations/listening";
import type { z } from "zod";

export type ListeningTestInput = z.infer<typeof listeningTestSchema>;

export class ListeningAttemptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ListeningAttemptError";
  }
}

const unsupportedRichMediaTypes = [
  ...unsupportedRichMediaQuestionTypes,
] as QuestionType[];

export function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");
}

export function normalizeAnswer(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:]/g, "")
    .replace(/\s+/g, " ");
}

export function isAnswerCorrect(
  submitted: string | null | undefined,
  correct: string | null | undefined,
) {
  const submittedValue = normalizeAnswer(submitted);
  const acceptedAnswers = (correct ?? "")
    .split("|")
    .map((item) => normalizeAnswer(item))
    .filter(Boolean);

  return Boolean(submittedValue && acceptedAnswers.includes(submittedValue));
}

export function estimateListeningBand(rawScore: number) {
  if (rawScore >= 39) return 9;
  if (rawScore >= 37) return 8.5;
  if (rawScore >= 35) return 8;
  if (rawScore >= 32) return 7.5;
  if (rawScore >= 30) return 7;
  if (rawScore >= 26) return 6.5;
  if (rawScore >= 23) return 6;
  if (rawScore >= 18) return 5.5;
  if (rawScore >= 16) return 5;
  if (rawScore >= 13) return 4.5;
  if (rawScore >= 10) return 4;
  if (rawScore >= 7) return 3.5;
  if (rawScore >= 5) return 3;
  if (rawScore >= 3) return 2.5;
  return rawScore > 0 ? 2 : 0;
}

export async function getAdminListeningTests(page = 1) {
  return prisma.test.findMany({
    take: 25,
    skip: (Math.max(1, Math.floor(page)) - 1) * 25,
    where: {
      sections: {
        some: { skill: SkillType.LISTENING },
      },
    },
    include: {
      sections: {
        where: { skill: SkillType.LISTENING },
        include: {
          listeningAudio: true,
          questions: {
            include: { options: { orderBy: { order: "asc" } } },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
      _count: { select: { attempts: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getPublishedListeningTests(userId?: string) {
  return prisma.test.findMany({
    where: {
      status: ContentStatus.PUBLISHED,
      sections: {
        some: { skill: SkillType.LISTENING },
        none: {
          skill: SkillType.LISTENING,
          questions: {
            some: {
              questionType: { in: unsupportedRichMediaTypes },
              scoring: { equals: Prisma.DbNull },
            },
          },
        },
      },
    },
    include: {
      sections: {
        where: { skill: SkillType.LISTENING },
        include: {
          listeningAudio: true,
          questions: true,
        },
        orderBy: { order: "asc" },
      },
      attempts: {
        where: { userId: userId ?? "" },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { result: true },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getListeningTestForAttempt(
  testId: string,
  userId: string,
) {
  const [test, latestAttempt] = await Promise.all([
    prisma.test.findFirst({
      where: {
        id: testId,
        status: ContentStatus.PUBLISHED,
        sections: {
          some: { skill: SkillType.LISTENING },
          none: {
            skill: SkillType.LISTENING,
            questions: {
              some: {
                questionType: { in: unsupportedRichMediaTypes },
                scoring: { equals: Prisma.DbNull },
              },
            },
          },
        },
      },
      include: {
        sections: {
          where: { skill: SkillType.LISTENING },
          include: {
            listeningAudio: true,
            questions: {
              include: { options: { orderBy: { order: "asc" } } },
              orderBy: { order: "asc" },
            },
          },
          orderBy: { order: "asc" },
        },
      },
    }),
    prisma.attempt.findFirst({
      where: {
        testId,
        userId,
        status: AttemptStatus.IN_PROGRESS,
      },
      include: {
        answers: true,
      },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  return { test, latestAttempt };
}

export async function createListeningTest(
  input: ListeningTestInput,
  adminId?: string,
) {
  const baseSlug = slugify(input.slug || input.title);
  const slug = await createUniqueSlug(baseSlug || "listening-test");

  return prisma.test.create({
    data: {
      title: input.title,
      slug,
      description: input.description,
      durationMinutes: input.durationMinutes,
      status: input.status,
      type: TestType.SECTION,
      createdById: adminId,
      sections: {
        create: input.parts.map((part) => ({
          title: part.title,
          instructions: part.instructions,
          order: part.order,
          durationMinutes: part.durationMinutes ?? null,
          skill: SkillType.LISTENING,
          listeningAudio: {
            create: {
              title: part.audioTitle || part.title,
              audioUrl: part.audioUrl,
              durationSec: part.durationSec ?? null,
              transcript: part.transcript ?? null,
            },
          },
          questions: {
            create: part.questions.map((question) => ({
              prompt: question.prompt,
              order: question.order,
              questionType: question.questionType as QuestionType,
              difficulty: question.difficulty,
              correctAnswer: question.correctAnswer,
              explanation: question.explanation ?? null,
              options: {
                create: question.options.map((option) => ({
                  text: option.text,
                  isCorrect: option.isCorrect,
                  order: option.order,
                })),
              },
            })),
          },
        })),
      },
    },
  });
}

export async function updateListeningTest(
  testId: string,
  input: ListeningTestInput,
) {
  const original = await prisma.test.findUnique({
    where: { id: testId },
    include: { _count: { select: { attempts: true } } },
  });
  if (original?._count.attempts)
    return createListeningTest(
      { ...input, status: "DRAFT", slug: null },
      original.createdById ?? undefined,
    );
  const slug = input.slug ? slugify(input.slug) : undefined;

  return prisma.$transaction(async (tx) => {
    await tx.testSection.deleteMany({
      where: { testId, skill: SkillType.LISTENING },
    });

    return tx.test.update({
      where: { id: testId },
      data: {
        title: input.title,
        ...(slug ? { slug } : {}),
        description: input.description,
        durationMinutes: input.durationMinutes,
        status: input.status,
        sections: {
          create: input.parts.map((part) => ({
            title: part.title,
            instructions: part.instructions,
            order: part.order,
            durationMinutes: part.durationMinutes ?? null,
            skill: SkillType.LISTENING,
            listeningAudio: {
              create: {
                title: part.audioTitle || part.title,
                audioUrl: part.audioUrl,
                durationSec: part.durationSec ?? null,
                transcript: part.transcript ?? null,
              },
            },
            questions: {
              create: part.questions.map((question) => ({
                prompt: question.prompt,
                order: question.order,
                questionType: question.questionType as QuestionType,
                difficulty: question.difficulty,
                correctAnswer: question.correctAnswer,
                explanation: question.explanation ?? null,
                options: {
                  create: question.options.map((option) => ({
                    text: option.text,
                    isCorrect: option.isCorrect,
                    order: option.order,
                  })),
                },
              })),
            },
          })),
        },
      },
    });
  });
}

export async function deleteListeningTest(testId: string) {
  if (await prisma.attempt.count({ where: { testId } }))
    return prisma.test.update({
      where: { id: testId },
      data: { status: ContentStatus.ARCHIVED },
    });
  return prisma.test.delete({ where: { id: testId } });
}

export async function setListeningTestStatus(
  testId: string,
  status: ContentStatus,
) {
  if (status === ContentStatus.PUBLISHED) {
    const saved = await prisma.test.findUnique({
      where: { id: testId },
      select: { authoring: true },
    });
    if (saved?.authoring) {
      const parsed = documentSchema.safeParse(saved.authoring);
      if (
        !parsed.success ||
        validateDocument(parsed.data).some((w) => w.critical)
      )
        throw new QuestionCapabilityError();
    }
    const unsupportedQuestion = await prisma.question.findFirst({
      where: {
        section: { testId, skill: SkillType.LISTENING },
        questionType: { in: unsupportedRichMediaTypes },
        scoring: { equals: Prisma.DbNull },
      },
      select: { questionType: true },
    });

    if (unsupportedQuestion) {
      throw new QuestionCapabilityError(unsupportedQuestion.questionType);
    }
  }

  return prisma.test.update({
    where: { id: testId },
    data: { status },
  });
}

async function createUniqueSlug(baseSlug: string) {
  let slug = baseSlug;
  let index = 1;

  while (
    await prisma.test.findUnique({ where: { slug }, select: { id: true } })
  ) {
    index += 1;
    slug = `${baseSlug}-${index}`;
  }

  return slug;
}

export type ListeningAnswerInput = {
  value?: string | null;
  selectedOptionId?: string | null;
  markedForReview?: boolean;
};

export async function saveListeningAttempt(input: {
  userId: string;
  testId: string;
  attemptId?: string | null;
  currentQuestionIndex?: number;
  timeRemainingSec?: number;
  answers: Record<string, ListeningAnswerInput>;
}) {
  const attempt = input.attemptId
    ? await prisma.attempt.findFirst({
        where: {
          id: input.attemptId,
          userId: input.userId,
          testId: input.testId,
          status: AttemptStatus.IN_PROGRESS,
          test: {
            status: ContentStatus.PUBLISHED,
            sections: {
              some: { skill: SkillType.LISTENING },
              none: {
                skill: SkillType.LISTENING,
                questions: {
                  some: {
                    questionType: { in: unsupportedRichMediaTypes },
                    scoring: { equals: Prisma.DbNull },
                  },
                },
              },
            },
          },
        },
      })
    : await prisma.attempt.findFirst({
        where: {
          userId: input.userId,
          testId: input.testId,
          status: AttemptStatus.IN_PROGRESS,
          test: {
            status: ContentStatus.PUBLISHED,
            sections: {
              some: { skill: SkillType.LISTENING },
              none: {
                skill: SkillType.LISTENING,
                questions: {
                  some: {
                    questionType: { in: unsupportedRichMediaTypes },
                    scoring: { equals: Prisma.DbNull },
                  },
                },
              },
            },
          },
        },
        orderBy: { updatedAt: "desc" },
      });

  if (input.attemptId && !attempt) {
    throw new ListeningAttemptError(
      "The active listening attempt was not found.",
    );
  }

  if (!attempt) {
    const availableTest = await prisma.test.findFirst({
      where: {
        id: input.testId,
        status: ContentStatus.PUBLISHED,
        sections: {
          some: { skill: SkillType.LISTENING },
          none: {
            skill: SkillType.LISTENING,
            questions: {
              some: {
                questionType: { in: unsupportedRichMediaTypes },
                scoring: { equals: Prisma.DbNull },
              },
            },
          },
        },
      },
      select: { id: true },
    });
    if (!availableTest)
      throw new ListeningAttemptError("Listening test is not available.");
  }

  const activeAttempt =
    attempt ??
    (await prisma.attempt.create({
      data: {
        userId: input.userId,
        testId: input.testId,
        status: AttemptStatus.IN_PROGRESS,
        currentQuestionIndex: input.currentQuestionIndex ?? 0,
        timeRemainingSec: input.timeRemainingSec,
      },
    }));

  const questionIds = Object.keys(input.answers);
  const [questions, storedAnswers] = questionIds.length
    ? await Promise.all([
        prisma.question.findMany({
          where: {
            id: { in: questionIds },
            section: { testId: input.testId, skill: SkillType.LISTENING },
          },
          select: { id: true, options: { select: { id: true } } },
        }),
        prisma.attemptAnswer.findMany({
          where: {
            attemptId: activeAttempt.id,
            questionId: { in: questionIds },
          },
          select: {
            questionId: true,
            textAnswer: true,
            selectedOptionId: true,
            markedForReview: true,
          },
        }),
      ])
    : [[], []];
  const optionIdsByQuestion = new Map(
    questions.map((question) => [
      question.id,
      new Set(question.options.map((option) => option.id)),
    ]),
  );
  const answerWrites = getChangedPracticeAnswerWrites(
    input.answers,
    optionIdsByQuestion,
    storedAnswers,
  );

  await prisma.$transaction([
    prisma.attempt.update({
      where: { id: activeAttempt.id },
      data: {
        currentQuestionIndex: input.currentQuestionIndex,
        timeRemainingSec: input.timeRemainingSec,
      },
    }),
    ...answerWrites.map(({ questionId, data }) =>
      prisma.attemptAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: activeAttempt.id,
            questionId,
          },
        },
        update: data,
        create: {
          attemptId: activeAttempt.id,
          questionId,
          ...data,
        },
      }),
    ),
  ]);

  return activeAttempt;
}

export async function submitListeningAttempt(input: {
  userId: string;
  testId: string;
  attemptId?: string | null;
  currentQuestionIndex?: number;
  timeRemainingSec?: number;
  answers: Record<string, ListeningAnswerInput>;
}) {
  const attempt = await saveListeningAttempt(input);
  const questions = await prisma.question.findMany({
    where: { section: { testId: input.testId, skill: SkillType.LISTENING } },
    include: { options: true },
    orderBy: { order: "asc" },
  });
  const savedAnswers = await prisma.attemptAnswer.findMany({
    where: { attemptId: attempt.id },
  });
  const answersByQuestion = new Map(
    savedAnswers.map((answer) => [answer.questionId, answer]),
  );

  let rawScore = 0;
  const scoredAnswers = questions.map((question) => {
    const answer = answersByQuestion.get(question.id);
    const selectedOption = question.options.find(
      (option) => option.id === answer?.selectedOptionId,
    );
    const submittedValue = selectedOption?.text ?? answer?.textAnswer;
    const answered = Boolean(submittedValue?.trim());
    const metadata = scoringMetadata(question.scoring);
    const correct = metadata
      ? checkIeltsAnswer(
          answer?.textAnswer,
          metadata.accepted,
          metadata.restriction,
        )
      : question.questionType === QuestionType.MULTIPLE_CHOICE && selectedOption
        ? selectedOption.isCorrect
        : isAnswerCorrect(submittedValue, question.correctAnswer);

    if (correct) rawScore += 1;

    return { question, submittedValue, answered, correct };
  });

  await prisma.$transaction(
    scoredAnswers.map(({ question, correct }) =>
      prisma.attemptAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: attempt.id,
            questionId: question.id,
          },
        },
        update: {
          isCorrect: correct,
          score: correct ? question.points : 0,
          feedback: question.explanation,
        },
        create: {
          attemptId: attempt.id,
          questionId: question.id,
          isCorrect: correct,
          score: correct ? question.points : 0,
          feedback: question.explanation,
        },
      }),
    ),
  );

  const mistakes = scoredAnswers.filter((row) => row.answered && !row.correct);

  if (mistakes.length) {
    await prisma.$transaction([
      prisma.mistakeItem.deleteMany({
        where: {
          userId: input.userId,
          questionId: { in: mistakes.map((row) => row.question.id) },
          skill: SkillType.LISTENING,
          status: MistakeStatus.OPEN,
        },
      }),
      prisma.mistakeItem.createMany({
        data: mistakes.map(({ question, submittedValue }) => ({
          userId: input.userId,
          questionId: question.id,
          skill: SkillType.LISTENING,
          source: MistakeSource.LISTENING,
          sourceId: attempt.id,
          category: "Wrong answer",
          questionType: question.questionType,
          questionText: question.prompt,
          note: `Listening mistake on question ${question.order}. Your answer: ${submittedValue ?? "Skipped"}.`,
          userAnswer: submittedValue ?? null,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          correction:
            `Correct answer: ${question.correctAnswer ?? "Not set"}. ${question.explanation ?? ""}`.trim(),
          retryUrl: `/tests/listening/${input.testId}/review/${attempt.id}`,
          fingerprint: `LISTENING:${question.id}`,
          metadata: {
            attemptId: attempt.id,
            testId: input.testId,
            questionOrder: question.order,
          },
          status: MistakeStatus.OPEN,
        })),
      }),
    ]);
  }

  const authoredTest = await prisma.test.findUnique({
    where: { id: input.testId },
    select: { authoring: true },
  });
  const authoring = documentSchema.safeParse(authoredTest?.authoring);
  const bandScore =
    authoring.success && questions.length !== 40
      ? null
      : estimateListeningBand(rawScore);

  const [updatedAttempt, result] = await prisma.$transaction([
    prisma.attempt.update({
      where: { id: attempt.id },
      data: {
        status: AttemptStatus.SCORED,
        completedAt: new Date(),
        timeRemainingSec: input.timeRemainingSec,
        currentQuestionIndex: input.currentQuestionIndex,
      },
    }),
    prisma.testResult.upsert({
      where: { attemptId: attempt.id },
      update: {
        totalScore: rawScore,
        bandScore,
        listeningScore: bandScore,
        summary: `Listening raw score ${rawScore}/${questions.length}. ${bandScore === null ? "Raw-score practice; no band estimate." : `Estimated band ${bandScore.toFixed(1)}.`}`,
      },
      create: {
        attemptId: attempt.id,
        totalScore: rawScore,
        bandScore,
        listeningScore: bandScore,
        summary: `Listening raw score ${rawScore}/${questions.length}. ${bandScore === null ? "Raw-score practice; no band estimate." : `Estimated band ${bandScore.toFixed(1)}.`}`,
      },
    }),
  ]);

  return {
    attempt: updatedAttempt,
    result,
    rawScore,
    totalQuestions: questions.length,
  };
}

export async function getListeningResult(input: {
  userId: string;
  testId: string;
  attemptId: string;
}) {
  return prisma.attempt.findFirst({
    where: {
      id: input.attemptId,
      userId: input.userId,
      testId: input.testId,
      test: { sections: { some: { skill: SkillType.LISTENING } } },
    },
    include: {
      test: {
        include: {
          sections: {
            where: { skill: SkillType.LISTENING },
            include: {
              listeningAudio: true,
              questions: {
                include: {
                  options: { orderBy: { order: "asc" } },
                },
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
      },
      result: true,
      answers: {
        include: {
          selectedOption: true,
          question: {
            include: {
              options: { orderBy: { order: "asc" } },
              section: true,
            },
          },
        },
      },
    },
  });
}

export async function getLatestListeningResult(input: {
  userId: string;
  testId: string;
}) {
  return prisma.attempt.findFirst({
    where: {
      userId: input.userId,
      testId: input.testId,
      result: { isNot: null },
      test: { sections: { some: { skill: SkillType.LISTENING } } },
    },
    include: {
      test: {
        include: {
          sections: {
            where: { skill: SkillType.LISTENING },
            include: {
              listeningAudio: true,
              questions: {
                include: {
                  options: { orderBy: { order: "asc" } },
                },
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
        },
      },
      result: true,
      answers: {
        include: {
          selectedOption: true,
          question: {
            include: {
              options: { orderBy: { order: "asc" } },
              section: true,
            },
          },
        },
      },
    },
    orderBy: { completedAt: "desc" },
  });
}

export function getQuestionStatus(answer: {
  textAnswer?: string | null;
  selectedOptionId?: string | null;
  isCorrect?: boolean | null;
}): "SKIPPED" | "CORRECT" | "INCORRECT" {
  if (!answer.textAnswer && !answer.selectedOptionId) return "SKIPPED";
  return answer.isCorrect ? "CORRECT" : "INCORRECT";
}

export function toPrismaJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}
