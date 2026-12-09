import { estimateGeneralReadingBand } from "@/lib/ielts/bands";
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
import type { readingTestSchema } from "@/lib/validations/reading";
import type { z } from "zod";

export type ReadingTestInput = z.infer<typeof readingTestSchema>;

export class ReadingAttemptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReadingAttemptError";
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

export function normalizeReadingAnswer(value: string | null | undefined) {
  return (value ?? "")
    .toLowerCase()
    .trim()
    .replace(/[.,!?;:]/g, "")
    .replace(/\s+/g, " ");
}

export function isReadingAnswerCorrect(
  submitted: string | null | undefined,
  correct: string | null | undefined,
) {
  const submittedValue = normalizeReadingAnswer(submitted);
  const acceptedAnswers = (correct ?? "")
    .split("|")
    .map((item) => normalizeReadingAnswer(item))
    .filter(Boolean);

  return Boolean(submittedValue && acceptedAnswers.includes(submittedValue));
}

export function estimateReadingBand(rawScore: number) {
  if (rawScore >= 39) return 9;
  if (rawScore >= 37) return 8.5;
  if (rawScore >= 35) return 8;
  if (rawScore >= 33) return 7.5;
  if (rawScore >= 30) return 7;
  if (rawScore >= 27) return 6.5;
  if (rawScore >= 23) return 6;
  if (rawScore >= 19) return 5.5;
  if (rawScore >= 15) return 5;
  if (rawScore >= 13) return 4.5;
  if (rawScore >= 10) return 4;
  if (rawScore >= 8) return 3.5;
  if (rawScore >= 6) return 3;
  if (rawScore >= 4) return 2.5;
  return rawScore > 0 ? 2 : 0;
}

export async function getAdminReadingTests(page = 1) {
  return prisma.test.findMany({
    take: 25,
    skip: (Math.max(1, Math.floor(page)) - 1) * 25,
    where: {
      sections: {
        some: { skill: SkillType.READING },
      },
    },
    include: {
      sections: {
        where: { skill: SkillType.READING },
        include: {
          readingPassages: {
            include: {
              questions: {
                include: { options: { orderBy: { order: "asc" } } },
                orderBy: { order: "asc" },
              },
            },
            orderBy: { order: "asc" },
          },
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

export async function getPublishedReadingTests(userId?: string) {
  return prisma.test.findMany({
    where: {
      status: ContentStatus.PUBLISHED,
      sections: {
        some: { skill: SkillType.READING },
        none: {
          skill: SkillType.READING,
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
        where: { skill: SkillType.READING },
        include: {
          readingPassages: true,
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

export async function getReadingTestForAttempt(testId: string, userId: string) {
  const [test, latestAttempt] = await Promise.all([
    prisma.test.findFirst({
      where: {
        id: testId,
        status: ContentStatus.PUBLISHED,
        sections: {
          some: { skill: SkillType.READING },
          none: {
            skill: SkillType.READING,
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
          where: { skill: SkillType.READING },
          include: {
            readingPassages: {
              include: {
                questions: {
                  include: { options: { orderBy: { order: "asc" } } },
                  orderBy: { order: "asc" },
                },
              },
              orderBy: { order: "asc" },
            },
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

export async function createReadingTest(
  input: ReadingTestInput,
  adminId?: string,
) {
  const baseSlug = slugify(input.slug || input.title);
  const slug = await createUniqueSlug(baseSlug || "reading-test");

  return prisma.test.create({
    data: {
      title: input.title,
      slug,
      description: input.description,
      durationMinutes: input.durationMinutes,
      status: input.status,
      tags: input.tags,
      type: TestType.SECTION,
      createdById: adminId,
      sections: {
        create: input.passages.map((passage) => ({
          title: `Passage ${passage.order}: ${passage.title}`,
          instructions: passage.instructions,
          order: passage.order,
          durationMinutes: passage.durationMinutes ?? null,
          skill: SkillType.READING,
          readingPassages: {
            create: {
              title: passage.title,
              content: passage.content,
              order: 1,
            },
          },
          questions: {
            create: passage.questions.map((question) => ({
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
    include: {
      sections: { include: { readingPassages: true, questions: true } },
    },
  });
}

export async function updateReadingTest(
  testId: string,
  input: ReadingTestInput,
) {
  const original = await prisma.test.findUnique({
    where: { id: testId },
    include: { _count: { select: { attempts: true } } },
  });
  if (original?._count.attempts)
    return createReadingTest(
      { ...input, status: "DRAFT", slug: null },
      original.createdById ?? undefined,
    );
  const slug = input.slug ? slugify(input.slug) : undefined;

  return prisma.$transaction(async (tx) => {
    await tx.testSection.deleteMany({
      where: { testId, skill: SkillType.READING },
    });

    return tx.test.update({
      where: { id: testId },
      data: {
        title: input.title,
        ...(slug ? { slug } : {}),
        description: input.description,
        durationMinutes: input.durationMinutes,
        status: input.status,
        tags: input.tags,
        sections: {
          create: input.passages.map((passage) => ({
            title: `Passage ${passage.order}: ${passage.title}`,
            instructions: passage.instructions,
            order: passage.order,
            durationMinutes: passage.durationMinutes ?? null,
            skill: SkillType.READING,
            readingPassages: {
              create: {
                title: passage.title,
                content: passage.content,
                order: 1,
              },
            },
            questions: {
              create: passage.questions.map((question) => ({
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

export async function deleteReadingTest(testId: string) {
  if (await prisma.attempt.count({ where: { testId } }))
    return prisma.test.update({
      where: { id: testId },
      data: { status: ContentStatus.ARCHIVED },
    });
  return prisma.test.delete({ where: { id: testId } });
}

export async function setReadingTestStatus(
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
        section: { testId, skill: SkillType.READING },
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

export type ReadingAnswerInput = {
  value?: string | null;
  selectedOptionId?: string | null;
  markedForReview?: boolean;
};

export async function saveReadingAttempt(input: {
  userId: string;
  testId: string;
  attemptId?: string | null;
  currentQuestionIndex?: number;
  timeRemainingSec?: number;
  answers: Record<string, ReadingAnswerInput>;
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
              some: { skill: SkillType.READING },
              none: {
                skill: SkillType.READING,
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
              some: { skill: SkillType.READING },
              none: {
                skill: SkillType.READING,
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
    throw new ReadingAttemptError("The active reading attempt was not found.");
  }

  if (!attempt) {
    const availableTest = await prisma.test.findFirst({
      where: {
        id: input.testId,
        status: ContentStatus.PUBLISHED,
        sections: {
          some: { skill: SkillType.READING },
          none: {
            skill: SkillType.READING,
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
      throw new ReadingAttemptError("Reading test is not available.");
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
            section: { testId: input.testId, skill: SkillType.READING },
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

export async function submitReadingAttempt(input: {
  userId: string;
  testId: string;
  attemptId?: string | null;
  currentQuestionIndex?: number;
  timeRemainingSec?: number;
  answers: Record<string, ReadingAnswerInput>;
}) {
  const attempt = await saveReadingAttempt(input);
  const questions = await prisma.question.findMany({
    where: { section: { testId: input.testId, skill: SkillType.READING } },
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
        : isReadingAnswerCorrect(submittedValue, question.correctAnswer);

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
          skill: SkillType.READING,
          status: MistakeStatus.OPEN,
        },
      }),
      prisma.mistakeItem.createMany({
        data: mistakes.map(({ question, submittedValue }) => ({
          userId: input.userId,
          questionId: question.id,
          skill: SkillType.READING,
          source: MistakeSource.READING,
          sourceId: attempt.id,
          category: "Wrong answer",
          questionType: question.questionType,
          questionText: question.prompt,
          note: `Reading mistake on question ${question.order}. Your answer: ${submittedValue ?? "Skipped"}.`,
          userAnswer: submittedValue ?? null,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          correction:
            `Correct answer: ${question.correctAnswer ?? "Not set"}. ${question.explanation ?? ""}`.trim(),
          retryUrl: `/tests/reading/${input.testId}/review/${attempt.id}`,
          fingerprint: `READING:${question.id}`,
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
      : authoring.success && authoring.data.module === "general"
        ? estimateGeneralReadingBand(rawScore)
        : estimateReadingBand(rawScore);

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
        readingScore: bandScore,
        summary: `Reading raw score ${rawScore}/${questions.length}. ${bandScore === null ? "Raw-score practice; no band estimate." : `Estimated band ${bandScore.toFixed(1)}.`}`,
      },
      create: {
        attemptId: attempt.id,
        totalScore: rawScore,
        bandScore,
        readingScore: bandScore,
        summary: `Reading raw score ${rawScore}/${questions.length}. ${bandScore === null ? "Raw-score practice; no band estimate." : `Estimated band ${bandScore.toFixed(1)}.`}`,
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

export async function getReadingResult(input: {
  userId: string;
  testId: string;
  attemptId: string;
}) {
  return prisma.attempt.findFirst({
    where: {
      id: input.attemptId,
      userId: input.userId,
      testId: input.testId,
      test: { sections: { some: { skill: SkillType.READING } } },
    },
    include: {
      test: {
        include: {
          sections: {
            where: { skill: SkillType.READING },
            include: {
              readingPassages: true,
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

export async function getLatestReadingResult(input: {
  userId: string;
  testId: string;
}) {
  return prisma.attempt.findFirst({
    where: {
      userId: input.userId,
      testId: input.testId,
      result: { isNot: null },
      test: { sections: { some: { skill: SkillType.READING } } },
    },
    include: {
      test: {
        include: {
          sections: {
            where: { skill: SkillType.READING },
            include: {
              readingPassages: true,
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
