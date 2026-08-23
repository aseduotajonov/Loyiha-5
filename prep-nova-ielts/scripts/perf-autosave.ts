import { performance } from "node:perf_hooks";
import { ContentStatus, SkillType } from "@prisma/client";
import { saveListeningAttempt } from "../src/lib/listening";
import { prisma } from "../src/lib/prisma";
import { unsupportedRichMediaQuestionTypes } from "../src/lib/question-capabilities";
import { saveReadingAttempt } from "../src/lib/reading";

const iterations = Number(process.env.PERF_ITERATIONS || 5);
const email = `perf-autosave-${Date.now()}@prepnova.test`;
const user = await prisma.user.create({ data: { email, name: "Performance audit" } });

try {
  const results = [];
  for (const skill of [SkillType.LISTENING, SkillType.READING] as const) {
    const test = await prisma.test.findFirstOrThrow({
      where: {
        status: ContentStatus.PUBLISHED,
        sections: {
          some: { skill, questions: { some: {} } },
          none: {
            skill,
            questions: {
              some: { questionType: { in: [...unsupportedRichMediaQuestionTypes] } },
            },
          },
        },
      },
      select: {
        id: true,
        sections: {
          where: { skill },
          select: {
            questions: {
              select: { id: true },
              orderBy: { order: "asc" },
            },
          },
        },
      },
    });
    const questionIds = test.sections.flatMap((section) =>
      section.questions.map((question) => question.id),
    );
    const answers = Object.fromEntries(
      questionIds.map((questionId) => [
        questionId,
        { value: "", selectedOptionId: null, markedForReview: false },
      ]),
    );
    const save = skill === SkillType.LISTENING ? saveListeningAttempt : saveReadingAttempt;
    const initial = await save({
      userId: user.id,
      testId: test.id,
      currentQuestionIndex: 0,
      timeRemainingSec: 1800,
      answers,
    });
    const blankAnswerRows = await prisma.attemptAnswer.count({
      where: { attemptId: initial.id, questionId: { in: questionIds } },
    });
    const timings = [];
    for (let index = 0; index < iterations; index += 1) {
      const startedAt = performance.now();
      await save({
        userId: user.id,
        testId: test.id,
        attemptId: initial.id,
        currentQuestionIndex: index,
        timeRemainingSec: 1800 - index,
        answers,
      });
      timings.push(performance.now() - startedAt);
    }
    timings.sort((left, right) => left - right);
    results.push({
      skill,
      questionCount: questionIds.length,
      blankAnswerRows,
      iterations,
      unchangedSaveMedianMs: round(timings[Math.floor(timings.length / 2)]),
      unchangedSaveMinMs: round(timings[0]),
      unchangedSaveMaxMs: round(timings.at(-1) ?? 0),
    });
  }
  console.log(JSON.stringify(results, null, 2));
} finally {
  await prisma.user.delete({ where: { id: user.id } }).catch(() => undefined);
  await prisma.$disconnect();
}

function round(value: number) {
  return Math.round(value * 10) / 10;
}
