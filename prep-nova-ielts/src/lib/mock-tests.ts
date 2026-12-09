import { SPEAKING_ENABLED } from "@/constants/speaking";
import {
  AttemptStatus,
  ContentStatus,
  MistakeSource,
  MistakeStatus,
  Prisma,
  QuestionType,
  SkillType,
  SubmissionStatus,
  TestType,
  TranscriptSource,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { unsupportedRichMediaQuestionTypes } from "@/lib/question-capabilities";
import { PlanAccessError, getSubscriptionAccess, startOfCurrentMonth } from "@/lib/subscription";

export type MockAnswerInput = {
  value?: string | null;
  selectedOptionId?: string | null;
  markedForReview?: boolean;
};

export type MockSaveInput = {
  attemptId?: string | null;
  testId: string;
  userId: string;
  currentSectionIndex?: number;
  timeRemainingSec?: number | null;
  answers?: Record<string, MockAnswerInput>;
  writing?: {
    taskId: string;
    content: string;
    timeSpentSec?: number | null;
  } | null;
  speaking?: {
    questionId: string;
    transcript?: string | null;
    audioUrl?: string | null;
    durationSec?: number | null;
    preparationSec?: number | null;
  } | null;
};

type SkillScore = {
  skill: SkillType;
  label: string;
  band: number;
  rawScore?: number;
  totalQuestions?: number;
  answered?: number;
  skipped?: number;
  summary: string;
};

type ScoredObjectiveAnswer = {
  skill: SkillType;
  questionId: string;
  questionText: string;
  questionType: QuestionType;
  questionOrder: number;
  submittedValue: string;
  correctAnswer: string | null;
  explanation: string | null;
  points: number;
  answered: boolean;
  correct: boolean;
  markedForReview: boolean;
};

const skillLabels: Record<SkillType, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

const unsupportedRichMediaTypes = [...unsupportedRichMediaQuestionTypes] as QuestionType[];

export async function getPublishedFullMocks(userId: string) {
  const access = await getSubscriptionAccess(userId);
  const tests = await prisma.test.findMany({
    where: {
      type: TestType.FULL,
      status: ContentStatus.PUBLISHED,
      sections: {
        none: { questions: { some: { questionType: { in: unsupportedRichMediaTypes } } } },
      },
    },
    include: {
      attempts: {
        where: { userId, result: { isNot: null } },
        include: { result: true },
        orderBy: { completedAt: "desc" },
        take: 1,
      },
      sections: { select: { skill: true, durationMinutes: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return { access, tests };
}

export async function getRecentFullMockAttempts(userId: string, take = 6) {
  return prisma.attempt.findMany({
    where: {
      userId,
      test: {
        type: TestType.FULL,
        status: ContentStatus.PUBLISHED,
      },
    },
    select: {
      id: true,
      testId: true,
      status: true,
      startedAt: true,
      completedAt: true,
      updatedAt: true,
      test: {
        select: {
          title: true,
          durationMinutes: true,
        },
      },
      result: {
        select: {
          bandScore: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take,
  });
}

export async function getPublishedDiagnostics(userId: string) {
  const usage = await getMiniDiagnosticUsage(userId);
  const tests = await prisma.test.findMany({
    where: {
      type: TestType.DIAGNOSTIC,
      status: ContentStatus.PUBLISHED,
      sections: {
        none: { questions: { some: { questionType: { in: unsupportedRichMediaTypes } } } },
      },
    },
    include: {
      attempts: {
        where: { userId, result: { isNot: null } },
        include: { result: true },
        orderBy: { completedAt: "desc" },
        take: 1,
      },
      sections: { select: { skill: true, durationMinutes: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return { usage, tests };
}

export async function getMiniDiagnosticUsage(userId: string) {
  const access = await getSubscriptionAccess(userId);
  const used = await prisma.attempt.count({
    where: {
      userId,
      createdAt: { gte: startOfCurrentMonth() },
      status: { in: [AttemptStatus.IN_PROGRESS, AttemptStatus.SUBMITTED, AttemptStatus.SCORED] },
      test: { type: TestType.DIAGNOSTIC },
    },
  });
  const limit = access.entitlements.miniMocksMonthly;

  return {
    planSlug: access.plan.slug,
    used,
    limit,
    remaining: limit === null ? null : Math.max(limit - used, 0),
  };
}

export async function getMockTestForRunner(input: {
  testId: string;
  userId: string;
  type: "FULL" | "DIAGNOSTIC";
}) {
  const test = await prisma.test.findFirst({
    where: {
      id: input.testId,
      type: input.type,
      status: ContentStatus.PUBLISHED,
      sections: {
        none: { questions: { some: { questionType: { in: unsupportedRichMediaTypes } } } },
      },
    },
    include: {
      sections: {
        include: {
          listeningAudio: true,
          readingPassages: { orderBy: { order: "asc" } },
          writingTasks: { orderBy: { order: "asc" } },
          speakingQuestions: { orderBy: { order: "asc" } },
          questions: {
            include: { options: { orderBy: { order: "asc" } } },
            orderBy: { order: "asc" },
          },
        },
        orderBy: { order: "asc" },
      },
    },
  });

  if (!test) return { test: null, attempt: null };

  // While Speaking is paused, mocks run without their Speaking sections and
  // the timer drops the time those sections would have used.
  if (!SPEAKING_ENABLED) {
    const speakingMinutes = test.sections
      .filter((section) => section.skill === SkillType.SPEAKING)
      .reduce((sum, section) => sum + (section.durationMinutes ?? 0), 0);
    test.sections = test.sections.filter(
      (section) => section.skill !== SkillType.SPEAKING,
    );
    if (test.durationMinutes != null) {
      test.durationMinutes = Math.max(test.durationMinutes - speakingMinutes, 1);
    }
  }

  const attempt = await startOrResumeMockAttempt({
    userId: input.userId,
    testId: test.id,
    testType: test.type,
    isPremium: test.isPremium,
  });

  const hydratedAttempt = await prisma.attempt.findUnique({
    where: { id: attempt.id },
    include: {
      answers: true,
      writingSubmissions: { orderBy: { updatedAt: "desc" } },
      speakingSubmissions: { orderBy: { updatedAt: "desc" } },
    },
  });

  return { test, attempt: hydratedAttempt };
}

export async function saveMockAttempt(input: MockSaveInput) {
  const attempt = await resolveWritableAttempt(input.userId, input.testId, input.attemptId);
  const operations: Prisma.PrismaPromise<unknown>[] = [
    prisma.attempt.update({
      where: { id: attempt.id },
      data: {
        currentQuestionIndex: input.currentSectionIndex ?? attempt.currentQuestionIndex,
        timeRemainingSec: input.timeRemainingSec ?? attempt.timeRemainingSec,
      },
    }),
  ];

  const answers = input.answers ?? {};
  const questionIds = Object.keys(answers);
  const validQuestions = questionIds.length
    ? await prisma.question.findMany({
        where: { id: { in: questionIds }, section: { testId: input.testId } },
        select: { id: true, options: { select: { id: true } } },
      })
    : [];
  const validQuestionIds = new Set(validQuestions.map((question) => question.id));
  const optionIdsByQuestion = new Map(
    validQuestions.map((question) => [
      question.id,
      new Set(question.options.map((option) => option.id)),
    ]),
  );

  for (const [questionId, answer] of Object.entries(answers)) {
    if (!validQuestionIds.has(questionId)) continue;
    const selectedOptionId =
      answer.selectedOptionId && optionIdsByQuestion.get(questionId)?.has(answer.selectedOptionId)
        ? answer.selectedOptionId
        : null;
    operations.push(
      prisma.attemptAnswer.upsert({
        where: { attemptId_questionId: { attemptId: attempt.id, questionId } },
        update: {
          textAnswer: answer.value ?? null,
          selectedOptionId,
          markedForReview: Boolean(answer.markedForReview),
        },
        create: {
          attemptId: attempt.id,
          questionId,
          textAnswer: answer.value ?? null,
          selectedOptionId,
          markedForReview: Boolean(answer.markedForReview),
        },
      }),
    );
  }

  if (input.writing?.taskId) {
    const task = await prisma.writingTask.findFirst({
      where: { id: input.writing.taskId, section: { testId: input.testId } },
      select: { id: true },
    });
    if (task) {
      const existing = await prisma.writingSubmission.findFirst({
        where: { attemptId: attempt.id, writingTaskId: task.id, userId: input.userId },
        select: { id: true },
      });
      const wordCount = countWords(input.writing.content);
      if (existing) {
        operations.push(
          prisma.writingSubmission.update({
            where: { id: existing.id },
            data: {
              content: input.writing.content,
              wordCount,
              timeSpentSec: input.writing.timeSpentSec ?? null,
              status: SubmissionStatus.DRAFT,
            },
          }),
        );
      } else {
        operations.push(
          prisma.writingSubmission.create({
            data: {
              userId: input.userId,
              attemptId: attempt.id,
              writingTaskId: task.id,
              content: input.writing.content,
              wordCount,
              timeSpentSec: input.writing.timeSpentSec ?? null,
              status: SubmissionStatus.DRAFT,
            },
          }),
        );
      }
    }
  }

  if (SPEAKING_ENABLED && input.speaking?.questionId) {
    const question = await prisma.speakingQuestion.findFirst({
      where: { id: input.speaking.questionId, section: { testId: input.testId } },
      select: { id: true },
    });
    if (question) {
      const existing = await prisma.speakingSubmission.findFirst({
        where: { attemptId: attempt.id, speakingQuestionId: question.id, userId: input.userId },
        select: { id: true },
      });
      const data = {
        transcript: input.speaking.transcript ?? null,
        audioUrl: input.speaking.audioUrl ?? null,
        durationSec: input.speaking.durationSec ?? null,
        preparationSec: input.speaking.preparationSec ?? null,
        transcriptSource: input.speaking.transcript
          ? TranscriptSource.MANUAL
          : TranscriptSource.NONE,
        status: SubmissionStatus.DRAFT,
      };
      if (existing) {
        operations.push(prisma.speakingSubmission.update({ where: { id: existing.id }, data }));
      } else {
        operations.push(
          prisma.speakingSubmission.create({
            data: {
              userId: input.userId,
              attemptId: attempt.id,
              speakingQuestionId: question.id,
              ...data,
            },
          }),
        );
      }
    }
  }

  await prisma.$transaction(operations);
  return attempt;
}

export async function submitMockAttempt(input: MockSaveInput) {
  const attempt = await saveMockAttempt(input);
  const loaded = await prisma.attempt.findFirst({
    where: { id: attempt.id, userId: input.userId, testId: input.testId },
    include: {
      test: {
        include: {
          sections: {
            include: {
              questions: { include: { options: true }, orderBy: { order: "asc" } },
              writingTasks: { orderBy: { order: "asc" } },
              speakingQuestions: { orderBy: { order: "asc" } },
            },
            orderBy: { order: "asc" },
          },
        },
      },
      answers: true,
      writingSubmissions: true,
      speakingSubmissions: true,
    },
  });

  if (!loaded) throw new Error("Attempt was not found.");

  const scoreRows = scoreObjectiveSections(loaded.test.sections, loaded.answers);
  await prisma.$transaction(
    scoreRows.answers.map((row) =>
      prisma.attemptAnswer.upsert({
        where: {
          attemptId_questionId: {
            attemptId: loaded.id,
            questionId: row.questionId,
          },
        },
        update: {
          isCorrect: row.correct,
          score: row.correct ? row.points : 0,
          feedback: row.explanation,
        },
        create: {
          attemptId: loaded.id,
          questionId: row.questionId,
          isCorrect: row.correct,
          score: row.correct ? row.points : 0,
          feedback: row.explanation,
        },
      }),
    ),
  );

  const writing = scoreWriting(loaded.writingSubmissions[0]?.content ?? "");
  // Speaking is left out of the overall band while the section is paused.
  const speaking = SPEAKING_ENABLED
    ? scoreSpeaking(loaded.speakingSubmissions[0]?.transcript ?? "")
    : null;
  const skillScores = buildSkillScores(scoreRows, writing, speaking);
  const bands = skillScores.map((score) => score.band);
  const overallBand = roundToHalf(bands.reduce((sum, band) => sum + band, 0) / bands.length);
  const analysis = buildAnalysis(skillScores, overallBand, loaded.test.type);
  const rawScore = scoreRows.listening.rawScore + scoreRows.reading.rawScore;
  const reportData = {
    testId: loaded.testId,
    testTitle: loaded.test.title,
    testType: loaded.test.type,
    rawScore,
    objectiveQuestions: scoreRows.listening.totalQuestions + scoreRows.reading.totalQuestions,
    skills: skillScores,
    disclaimer:
      "This is an estimated AI-generated score for practice purposes only. It is not an official IELTS score.",
  };

  const now = new Date();
  const [, result] = await prisma.$transaction([
    prisma.attempt.update({
      where: { id: loaded.id },
      data: {
        status: AttemptStatus.SCORED,
        completedAt: now,
        currentQuestionIndex: input.currentSectionIndex ?? loaded.currentQuestionIndex,
        timeRemainingSec: input.timeRemainingSec ?? loaded.timeRemainingSec,
      },
    }),
    prisma.testResult.upsert({
      where: { attemptId: loaded.id },
      update: {
        totalScore: rawScore,
        bandScore: overallBand,
        listeningScore: scoreRows.listening.band,
        readingScore: scoreRows.reading.band,
        writingScore: writing.band,
        speakingScore: speaking?.band ?? null,
        strongAreas: analysis.strongAreas,
        weakAreas: analysis.weakAreas,
        recommendations: analysis.recommendations,
        reportData: toJson(reportData),
        summary: analysis.summary,
      },
      create: {
        attemptId: loaded.id,
        totalScore: rawScore,
        bandScore: overallBand,
        listeningScore: scoreRows.listening.band,
        readingScore: scoreRows.reading.band,
        writingScore: writing.band,
        speakingScore: speaking?.band ?? null,
        strongAreas: analysis.strongAreas,
        weakAreas: analysis.weakAreas,
        recommendations: analysis.recommendations,
        reportData: toJson(reportData),
        summary: analysis.summary,
      },
    }),
  ]);

  await Promise.all([
    saveMockMistakes({
      userId: input.userId,
      attemptId: loaded.id,
      testId: loaded.testId,
      scoredAnswers: scoreRows.answers,
    }),
    finalizeWritingEvaluation(input.userId, loaded.writingSubmissions[0], writing),
    speaking
      ? finalizeSpeakingEvaluation(input.userId, loaded.speakingSubmissions[0], speaking)
      : Promise.resolve(null),
    loaded.test.type === TestType.DIAGNOSTIC
      ? prisma.profile.upsert({
          where: { userId: input.userId },
          update: { currentIeltsLevel: overallBand },
          create: { userId: input.userId, currentIeltsLevel: overallBand },
        })
      : Promise.resolve(null),
  ]);

  return { attemptId: loaded.id, result, testType: loaded.test.type };
}

export async function getLatestMockResult(input: {
  userId: string;
  testId: string;
  type: "FULL" | "DIAGNOSTIC";
}) {
  return prisma.attempt.findFirst({
    where: {
      userId: input.userId,
      testId: input.testId,
      status: AttemptStatus.SCORED,
      test: { type: input.type },
      result: { isNot: null },
    },
    include: { test: true, result: true },
    orderBy: { completedAt: "desc" },
  });
}

export async function getMockResult(input: {
  userId: string;
  testId: string;
  attemptId?: string | null;
  type: "FULL" | "DIAGNOSTIC";
}) {
  const where: Prisma.AttemptWhereInput = {
    userId: input.userId,
    testId: input.testId,
    status: AttemptStatus.SCORED,
    test: { type: input.type },
    result: { isNot: null },
    ...(input.attemptId ? { id: input.attemptId } : {}),
  };

  return prisma.attempt.findFirst({
    where,
    include: {
      test: { include: { sections: { orderBy: { order: "asc" } } } },
      result: true,
      answers: true,
      writingSubmissions: { include: { aiEvaluation: true, writingTask: true } },
      speakingSubmissions: { include: { aiEvaluation: true, speakingQuestion: true } },
    },
    orderBy: { completedAt: "desc" },
  });
}

export async function getMockReportCsv(input: {
  userId: string;
  attemptId: string;
  requirePremiumReport?: boolean;
}) {
  const result = await prisma.attempt.findFirst({
    where: { id: input.attemptId, userId: input.userId, result: { isNot: null } },
    include: { test: true, result: true },
  });
  if (!result?.result) return null;

  if (input.requirePremiumReport) {
    const access = await getSubscriptionAccess(input.userId);
    if (!access.entitlements.downloadableReports) {
      throw new PlanAccessError("Premium downloadable reports are required.", "PLAN_REQUIRED");
    }
  }

  const rows = [
    ["Test", result.test.title],
    ["Type", result.test.type],
    ["Overall band", formatBand(result.result.bandScore)],
    ["Listening", formatBand(result.result.listeningScore)],
    ["Reading", formatBand(result.result.readingScore)],
    ["Writing", formatBand(result.result.writingScore)],
    ["Speaking", formatBand(result.result.speakingScore)],
    ["Strong areas", result.result.strongAreas.join("; ")],
    ["Weak areas", result.result.weakAreas.join("; ")],
    ["Recommendations", result.result.recommendations.join("; ")],
  ];

  return rows.map((row) => row.map(escapeCsv).join(",")).join("\n");
}

async function startOrResumeMockAttempt(input: {
  userId: string;
  testId: string;
  testType: TestType;
  isPremium: boolean;
}) {
  const existing = await prisma.attempt.findFirst({
    where: { userId: input.userId, testId: input.testId, status: AttemptStatus.IN_PROGRESS },
    orderBy: { updatedAt: "desc" },
  });
  if (existing) return existing;

  if (input.isPremium || input.testType === TestType.FULL) {
    const access = await getSubscriptionAccess(input.userId);
    if (!access.entitlements.fullMockTests) {
      throw new PlanAccessError("Premium is required for full skills practice.", "PLAN_REQUIRED");
    }
  }

  if (input.testType === TestType.DIAGNOSTIC) {
    const usage = await getMiniDiagnosticUsage(input.userId);
    if (usage.limit !== null && usage.used >= usage.limit) {
      throw new PlanAccessError(
        `Your ${usage.planSlug} plan includes ${usage.limit} mini mock per month.`,
        "LIMIT_REACHED",
        429,
      );
    }
  }

  return prisma.attempt.create({
    data: { userId: input.userId, testId: input.testId, status: AttemptStatus.IN_PROGRESS },
  });
}

async function resolveWritableAttempt(userId: string, testId: string, attemptId?: string | null) {
  if (attemptId) {
    const attempt = await prisma.attempt.findFirst({
      where: {
        id: attemptId,
        userId,
        testId,
        status: AttemptStatus.IN_PROGRESS,
        test: {
          status: ContentStatus.PUBLISHED,
          type: { in: [TestType.FULL, TestType.DIAGNOSTIC] },
          sections: {
            none: { questions: { some: { questionType: { in: unsupportedRichMediaTypes } } } },
          },
        },
      },
      include: { test: true },
    });
    if (!attempt) throw new Error("The active attempt could not be found.");
    return attempt;
  }

  const test = await prisma.test.findFirst({
    where: {
      id: testId,
      status: ContentStatus.PUBLISHED,
      type: { in: [TestType.FULL, TestType.DIAGNOSTIC] },
      sections: {
        none: { questions: { some: { questionType: { in: unsupportedRichMediaTypes } } } },
      },
    },
  });
  if (!test) throw new Error("The test could not be found.");
  return startOrResumeMockAttempt({
    userId,
    testId,
    testType: test.type,
    isPremium: test.isPremium,
  });
}

function scoreObjectiveSections(
  sections: {
    skill: SkillType;
    questions: {
      id: string;
      prompt: string;
      order: number;
      points: number;
      correctAnswer: string | null;
      explanation: string | null;
      questionType: QuestionType;
      options: { id: string; text: string; isCorrect: boolean }[];
    }[];
  }[],
  answers: {
    questionId: string;
    selectedOptionId: string | null;
    textAnswer: string | null;
    markedForReview: boolean;
  }[],
) {
  const answersByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const scoredAnswers = sections
    .filter(
      (section) => section.skill === SkillType.LISTENING || section.skill === SkillType.READING,
    )
    .flatMap((section) =>
      section.questions.map((question) => {
        const answer = answersByQuestion.get(question.id);
        const selectedOption = question.options.find(
          (option) => option.id === answer?.selectedOptionId,
        );
        const submittedValue = selectedOption?.text ?? answer?.textAnswer ?? "";
        const answered = Boolean(submittedValue.trim());
        const correct =
          question.questionType === QuestionType.MULTIPLE_CHOICE && selectedOption
            ? selectedOption.isCorrect
            : isAnswerCorrect(submittedValue, question.correctAnswer);

        return {
          skill: section.skill,
          questionId: question.id,
          questionText: question.prompt,
          questionType: question.questionType,
          questionOrder: question.order,
          submittedValue: submittedValue.trim(),
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
          points: question.points,
          answered,
          correct,
          markedForReview: Boolean(answer?.markedForReview),
        };
      }),
    );

  const listening = summarizeObjectiveSkill(scoredAnswers, SkillType.LISTENING);
  const reading = summarizeObjectiveSkill(scoredAnswers, SkillType.READING);

  return { answers: scoredAnswers, listening, reading };
}

function summarizeObjectiveSkill(answers: ScoredObjectiveAnswer[], skill: SkillType) {
  const rows = answers.filter((answer) => answer.skill === skill);
  const rawScore = rows.filter((answer) => answer.correct).length;
  const totalQuestions = rows.length;
  const answered = rows.filter((answer) => answer.answered).length;
  const skipped = totalQuestions - answered;
  const band = estimateObjectiveBand(rawScore, totalQuestions);

  return { skill, label: skillLabels[skill], band, rawScore, totalQuestions, answered, skipped };
}

function buildSkillScores(
  scoreRows: ReturnType<typeof scoreObjectiveSections>,
  writing: ReturnType<typeof scoreWriting>,
  speaking: ReturnType<typeof scoreSpeaking> | null,
): SkillScore[] {
  const scores: SkillScore[] = [
    {
      ...scoreRows.listening,
      summary: `${scoreRows.listening.rawScore}/${scoreRows.listening.totalQuestions} correct`,
    },
    {
      ...scoreRows.reading,
      summary: `${scoreRows.reading.rawScore}/${scoreRows.reading.totalQuestions} correct`,
    },
    {
      skill: SkillType.WRITING,
      label: "Writing",
      band: writing.band,
      summary: writing.summary,
    },
  ];
  if (speaking) {
    scores.push({
      skill: SkillType.SPEAKING,
      label: "Speaking",
      band: speaking.band,
      summary: speaking.summary,
    });
  }
  return scores;
}

function scoreWriting(content: string) {
  const words = countWords(content);
  const sentences = content.split(/[.!?]+/).filter((item) => item.trim().length > 12).length;
  const uniqueRatio = lexicalDiversity(content);
  let band = 4.5;
  if (words >= 70) band += 0.5;
  if (words >= 120) band += 0.5;
  if (words >= 180) band += 0.5;
  if (sentences >= 4) band += 0.5;
  if (uniqueRatio >= 0.55) band += 0.5;
  if (/\b(however|therefore|whereas|although|consequently|overall)\b/i.test(content)) band += 0.5;
  band = clampBand(roundToHalf(band));

  return {
    band,
    words,
    summary: words
      ? `${words} words with ${sentences} developed sentences.`
      : "No writing response submitted.",
    criteria: {
      estimatedBand: band,
      taskResponse: band,
      coherenceAndCohesion: clampBand(band - (sentences < 3 ? 0.5 : 0)),
      lexicalResource: clampBand(band + (uniqueRatio >= 0.55 ? 0.5 : -0.5)),
      grammaticalRangeAndAccuracy: clampBand(band - 0.5),
      mainProblems: writingProblems(words, sentences),
      improvementPlan:
        "Add a clear overview or thesis, develop each point with evidence, and proofread sentence control.",
      disclaimer:
        "This is an estimated AI-generated score for practice purposes only. It is not an official IELTS score.",
    },
  };
}

function scoreSpeaking(transcript: string) {
  const words = countWords(transcript);
  const uniqueRatio = lexicalDiversity(transcript);
  let band = 4.5;
  if (words >= 35) band += 0.5;
  if (words >= 70) band += 0.5;
  if (words >= 110) band += 0.5;
  if (uniqueRatio >= 0.55) band += 0.5;
  if (/\b(because|for example|however|in my opinion|as a result)\b/i.test(transcript)) band += 0.5;
  band = clampBand(roundToHalf(band));

  return {
    band,
    words,
    summary: words ? `${words} transcribed words submitted.` : "No speaking transcript submitted.",
    criteria: {
      estimatedBand: band,
      fluencyAndCoherence: band,
      lexicalResource: clampBand(band + (uniqueRatio >= 0.55 ? 0.5 : -0.5)),
      grammaticalRangeAndAccuracy: clampBand(band - 0.5),
      pronunciationEstimate: transcript ? clampBand(band - 0.5) : 0,
      answerRelevance: transcript ? band : 0,
      pauses: transcript
        ? ["Manual transcript mode cannot reliably measure pauses."]
        : ["No transcript submitted."],
      repetition: findRepeatedWords(transcript),
      suggestedBetterAnswer:
        "Give a direct answer, add one specific example, and finish with a clear personal opinion.",
      nextPracticeRecommendation:
        "Record a one-minute answer on the weakest topic and focus on extending ideas naturally.",
      disclaimer:
        "This is an estimated AI-generated score for practice purposes only. It is not an official IELTS score.",
    },
  };
}

function buildAnalysis(skillScores: SkillScore[], overallBand: number, type: TestType) {
  const sorted = [...skillScores].sort((left, right) => left.band - right.band);
  const weakAreas = sorted
    .filter((score) => score.band <= overallBand - 0.5)
    .map((score) => `${score.label}: ${score.summary}`);
  if (!weakAreas.length)
    weakAreas.push(
      `${sorted[0].label}: lowest relative skill at band ${sorted[0].band.toFixed(1)}.`,
    );

  const strongAreas = skillScores
    .filter((score) => score.band >= overallBand + 0.5 || score.band >= 7)
    .map((score) => `${score.label}: band ${score.band.toFixed(1)}`);
  if (!strongAreas.length)
    strongAreas.push(`${sorted[sorted.length - 1].label}: strongest current section.`);

  const recommendations = [
    `Prioritize ${sorted[0].label.toLowerCase()} practice during the next study block.`,
    type === TestType.DIAGNOSTIC
      ? "Generate or refresh your study plan so the dashboard uses this diagnostic baseline."
      : "Review this full skills practice, then schedule one targeted skill session before the next multi-skill check.",
    "Add every missed objective question to your mistake review routine.",
  ];

  return {
    strongAreas,
    weakAreas,
    recommendations,
    summary: `${type === TestType.DIAGNOSTIC ? "Diagnostic" : "Full skills practice"} estimated overall band ${overallBand.toFixed(1)}. Weakest area: ${sorted[0].label}.`,
  };
}

async function saveMockMistakes(input: {
  userId: string;
  attemptId: string;
  testId: string;
  scoredAnswers: ScoredObjectiveAnswer[];
}) {
  const mistakes = input.scoredAnswers.filter((answer) => answer.answered && !answer.correct);
  if (!mistakes.length) return;

  await prisma.$transaction(
    mistakes.map((answer) =>
      prisma.mistakeItem.upsert({
        where: {
          userId_fingerprint: {
            userId: input.userId,
            fingerprint: `MOCK:${input.attemptId}:${answer.questionId}`,
          },
        },
        update: {
          note: `${skillLabels[answer.skill]} mock mistake on question ${answer.questionOrder}.`,
          userAnswer: answer.submittedValue,
          correctAnswer: answer.correctAnswer,
          explanation: answer.explanation,
          updatedAt: new Date(),
        },
        create: {
          userId: input.userId,
          questionId: answer.questionId,
          skill: answer.skill,
          source:
            answer.skill === SkillType.LISTENING ? MistakeSource.LISTENING : MistakeSource.READING,
          sourceId: input.attemptId,
          category: "Mock test wrong answer",
          questionType: answer.questionType,
          questionText: answer.questionText,
          note: `${skillLabels[answer.skill]} mock mistake on question ${answer.questionOrder}.`,
          userAnswer: answer.submittedValue,
          correctAnswer: answer.correctAnswer,
          explanation: answer.explanation,
          correction:
            `Correct answer: ${answer.correctAnswer ?? "Not set"}. ${answer.explanation ?? ""}`.trim(),
          retryUrl: `/full-mock/${input.testId}/result?attemptId=${input.attemptId}`,
          fingerprint: `MOCK:${input.attemptId}:${answer.questionId}`,
          metadata: toJson({
            attemptId: input.attemptId,
            testId: input.testId,
            questionOrder: answer.questionOrder,
            markedForReview: answer.markedForReview,
          }),
          status: MistakeStatus.OPEN,
        },
      }),
    ),
  );
}

async function finalizeWritingEvaluation(
  userId: string,
  submission:
    { id: string; content: string; wordCount: number | null; writingTaskId: string } | undefined,
  writing: ReturnType<typeof scoreWriting>,
) {
  if (!submission) return;
  await prisma.writingSubmission.update({
    where: { id: submission.id },
    data: { status: SubmissionStatus.EVALUATED },
  });
  await prisma.aIEvaluation.upsert({
    where: { writingSubmissionId: submission.id },
    update: {
      provider: "mock-local",
      model: "heuristic",
      overallBand: writing.band,
      criteria: toJson(writing.criteria),
      feedback: writing.summary,
    },
    create: {
      userId,
      writingSubmissionId: submission.id,
      provider: "mock-local",
      model: "heuristic",
      overallBand: writing.band,
      criteria: toJson(writing.criteria),
      feedback: writing.summary,
    },
  });
}

async function finalizeSpeakingEvaluation(
  userId: string,
  submission: { id: string; transcript: string | null; speakingQuestionId: string } | undefined,
  speaking: ReturnType<typeof scoreSpeaking>,
) {
  if (!submission) return;
  await prisma.speakingSubmission.update({
    where: { id: submission.id },
    data: { status: SubmissionStatus.EVALUATED },
  });
  await prisma.aIEvaluation.upsert({
    where: { speakingSubmissionId: submission.id },
    update: {
      provider: "mock-local",
      model: "heuristic",
      overallBand: speaking.band,
      criteria: toJson(speaking.criteria),
      feedback: speaking.summary,
    },
    create: {
      userId,
      speakingSubmissionId: submission.id,
      provider: "mock-local",
      model: "heuristic",
      overallBand: speaking.band,
      criteria: toJson(speaking.criteria),
      feedback: speaking.summary,
    },
  });
}

function estimateObjectiveBand(rawScore: number, totalQuestions: number) {
  if (!totalQuestions) return 0;
  const percentage = rawScore / totalQuestions;
  if (percentage >= 0.9) return 8.5;
  if (percentage >= 0.8) return 7.5;
  if (percentage >= 0.7) return 7;
  if (percentage >= 0.6) return 6.5;
  if (percentage >= 0.5) return 6;
  if (percentage >= 0.4) return 5.5;
  if (percentage >= 0.3) return 5;
  return 4;
}

function isAnswerCorrect(value: string | null | undefined, correctAnswer: string | null) {
  if (!correctAnswer) return false;
  const accepted = correctAnswer.split("|").map(normalizeAnswer).filter(Boolean);
  return accepted.includes(normalizeAnswer(value ?? ""));
}

function normalizeAnswer(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ");
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function lexicalDiversity(value: string) {
  const words = value.toLowerCase().match(/[a-z']+/g) ?? [];
  if (!words.length) return 0;
  return new Set(words).size / words.length;
}

function findRepeatedWords(value: string) {
  const words = value.toLowerCase().match(/[a-z']+/g) ?? [];
  const counts = new Map<string, number>();
  for (const word of words) {
    if (word.length < 4) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 4)
    .sort((left, right) => right[1] - left[1])
    .slice(0, 3)
    .map(([word, count]) => `${word} repeated ${count} times`);
}

function writingProblems(words: number, sentences: number) {
  const problems: string[] = [];
  if (words < 120) problems.push("The response is too short to show full task development.");
  if (sentences < 4) problems.push("Develop more complete paragraphs with examples.");
  if (!problems.length) problems.push("Continue improving accuracy and topic-specific vocabulary.");
  return problems;
}

function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

function clampBand(value: number) {
  return Math.min(9, Math.max(0, value));
}

function toJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function formatBand(value: number | null | undefined) {
  return typeof value === "number" ? value.toFixed(1) : "";
}

function escapeCsv(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}
