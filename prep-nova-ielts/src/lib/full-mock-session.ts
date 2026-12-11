import { AttemptStatus, SkillType } from "@prisma/client";
import { cookies } from "next/headers";
import {
  fullMockCookieName,
  fullMockOverviewHref,
  openFullMockPlan,
  getFullMockProgress,
  planScope,
  type FullMockPlan,
  type FullMockScope,
} from "@/lib/full-mock-plan";
import type { PublicQuestion } from "@/components/ielts/group-renderer";
import type { Group } from "@/lib/ielts/model";
import {
  studentFormatting,
  studentGroups,
  studentScoring,
} from "@/lib/ielts/student";
import {
  getListeningTestForAttempt,
  saveListeningAttempt,
  submitListeningAttempt,
  type ListeningAnswerInput,
} from "@/lib/listening";
import { prisma } from "@/lib/prisma";
import { getReadingTestForAttempt, saveReadingAttempt, submitReadingAttempt } from "@/lib/reading";

/**
 * In a full mock the four Listening parts (and the three Reading passages) run
 * as one exam: one screen, one timer, questions numbered 1–40. Underneath, each
 * part keeps its own attempt, so scoring, results and the mock's progress work
 * exactly as for a single part.
 */

export type FullMockSkill = "LISTENING" | "READING";

export const FULL_MOCK_MINUTES: Record<FullMockSkill, number> = {
  LISTENING: 40,
  READING: 60,
};

type AnswerMap = Record<string, ListeningAnswerInput>;

type RunnerQuestion = {
  authored?: Partial<PublicQuestion>;
  id: string;
  prompt: string;
  questionType: string;
  order: number;
  options: { id: string; text: string; order: number }[];
};

export async function readFullMockPlan(
  userId: string,
  scope: FullMockScope = "FULL",
): Promise<FullMockPlan | null> {
  const store = await cookies();
  const plan = openFullMockPlan(
    store.get(fullMockCookieName(scope))?.value,
    userId,
  );
  // A cookie only ever holds its own kind of mock.
  return plan && planScope(plan.steps) === scope ? plan : null;
}

/**
 * Where the learner goes after finishing a full mock section: straight on to
 * the next unfinished one (Listening → Reading → Writing Task 1 → Task 2),
 * or back to the mock page once everything is done.
 */
export async function fullMockNextHref(userId: string, plan: FullMockPlan) {
  const progress = await getFullMockProgress(userId, plan);
  return progress.nextStage?.href ?? fullMockOverviewHref(progress.scope);
}

export function planTestIds(plan: FullMockPlan, skill: FullMockSkill) {
  const prefix = skill === "LISTENING" ? "L" : "R";
  return plan.steps.filter((step) => step.key.startsWith(prefix)).map((step) => step.id);
}

/** Shift every question number in a group: its range, gaps, inputs and instructions. */
export function shiftGroup(group: Group, offset: number): Group {
  if (!offset) return group;
  const gaps = (value: string) =>
    value.replace(/\[\[(\d+)((?::\d+)?)\]\]/g, (_, n: string, width: string) => `[[${Number(n) + offset}${width}]]`);
  return {
    ...group,
    range: group.range ? [group.range[0] + offset, group.range[1] + offset] : group.range,
    instructions: group.instructions.replace(
      /\b(Questions?|box(?:es)?)(\s+)(\d+)(?:(\s*(?:[–—-]|and|to)\s*)(\d+))?/gi,
      (_, word: string, space: string, first: string, joiner?: string, last?: string) =>
        `${word}${space}${Number(first) + offset}${last ? `${joiner}${Number(last) + offset}` : ""}`,
    ),
    layout: {
      ...group.layout,
      text: gaps(group.layout.text),
      rows: group.layout.rows.map((row) => row.map((cell) => ({ ...cell, text: gaps(cell.text) }))),
      nodes: group.layout.nodes.map((node) => ({ ...node, text: gaps(node.text) })),
      inputs: group.layout.inputs.map((input) => ({ ...input, number: input.number + offset })),
    },
  };
}

function runnerQuestions(
  questions: {
    id: string;
    prompt: string;
    questionType: string;
    order: number;
    scoring: unknown;
    options: { id: string; text: string; order: number }[];
  }[],
  offset: number,
): RunnerQuestion[] {
  return questions.map((question) => {
    const authored = studentScoring(question.scoring);
    return {
      authored: authored ? { ...authored, number: (authored.number ?? question.order) + offset } : undefined,
      id: question.id,
      prompt: question.prompt,
      questionType: question.questionType,
      order: question.order + offset,
      options: question.options.map((option) => ({
        id: option.id,
        text: option.text,
        order: option.order,
      })),
    };
  });
}

type Restored = {
  answers: Record<string, { value: string; selectedOptionId: string | null; markedForReview: boolean }>;
  timeRemainingSec: number | null;
  started: boolean;
};

/**
 * Attempts left open from before this mock was built would mix old answers
 * into it; close them so the mock starts clean.
 */
async function closeStaleAttempts(userId: string, testIds: string[], since: Date) {
  await prisma.attempt.updateMany({
    where: {
      userId,
      testId: { in: testIds },
      status: AttemptStatus.IN_PROGRESS,
      updatedAt: { lt: since },
    },
    data: { status: AttemptStatus.ABANDONED },
  });
}

function restore(
  restored: Restored,
  attempt: {
    timeRemainingSec: number | null;
    answers: { questionId: string; textAnswer: string | null; selectedOptionId: string | null; markedForReview: boolean }[];
  } | null,
) {
  if (!attempt) return;
  restored.started = true;
  if (attempt.timeRemainingSec != null) {
    restored.timeRemainingSec =
      restored.timeRemainingSec == null
        ? attempt.timeRemainingSec
        : Math.min(restored.timeRemainingSec, attempt.timeRemainingSec);
  }
  for (const answer of attempt.answers) {
    restored.answers[answer.questionId] = {
      value: answer.textAnswer ?? "",
      selectedOptionId: answer.selectedOptionId,
      markedForReview: answer.markedForReview,
    };
  }
}

export async function getFullMockListening(userId: string, plan: FullMockPlan) {
  const ids = planTestIds(plan, "LISTENING");
  await closeStaleAttempts(userId, ids, new Date(plan.createdAt));
  const loaded = await Promise.all(ids.map((id) => getListeningTestForAttempt(id, userId)));
  const restored: Restored = { answers: {}, timeRemainingSec: null, started: false };
  const parts = [];
  let offset = 0;
  for (const { test, latestAttempt } of loaded) {
    if (!test) continue;
    restore(restored, latestAttempt);
    for (const section of test.sections) {
      parts.push({
        id: section.id,
        title: `Part ${parts.length + 1}`,
        instructions: section.instructions ?? "",
        order: parts.length + 1,
        audio: section.listeningAudio
          ? {
              title: `Part ${parts.length + 1}`,
              url: section.listeningAudio.audioUrl,
              start: section.listeningAudio.startSec ?? 0,
              end: section.listeningAudio.endSec,
            }
          : null,
        groups: studentGroups(section.questionGroups)?.map((group) => shiftGroup(group, offset)),
        questions: runnerQuestions(section.questions, offset),
      });
      offset += section.questions.length;
    }
  }
  return { parts, ...restored };
}

export async function getFullMockReading(userId: string, plan: FullMockPlan) {
  const ids = planTestIds(plan, "READING");
  await closeStaleAttempts(userId, ids, new Date(plan.createdAt));
  const loaded = await Promise.all(ids.map((id) => getReadingTestForAttempt(id, userId)));
  const restored: Restored = { answers: {}, timeRemainingSec: null, started: false };
  const passages = [];
  let offset = 0;
  for (const { test, latestAttempt } of loaded) {
    if (!test) continue;
    restore(restored, latestAttempt);
    for (const section of test.sections) {
      const passage = section.readingPassages[0];
      passages.push({
        id: section.id,
        title: passage?.title ?? section.title,
        content: passage?.content ?? "",
        formatting: studentFormatting(test.authoring, section.id),
        instructions: section.instructions ?? "",
        order: passages.length + 1,
        groups: studentGroups(section.questionGroups)?.map((group) => shiftGroup(group, offset)),
        questions: runnerQuestions(section.questions, offset),
      });
      offset += section.questions.length;
    }
  }
  return { passages, ...restored };
}

/** Split the runner's answers by the part (test) each question belongs to. */
async function answersByTest(skill: FullMockSkill, testIds: string[], answers: AnswerMap) {
  const questions = await prisma.question.findMany({
    where: {
      id: { in: Object.keys(answers) },
      section: { testId: { in: testIds }, skill: skill as SkillType },
    },
    select: { id: true, section: { select: { testId: true } } },
  });
  const grouped = new Map<string, AnswerMap>(testIds.map((id) => [id, {}]));
  for (const question of questions) {
    grouped.get(question.section.testId)![question.id] = answers[question.id];
  }
  return grouped;
}

export async function saveFullMockAnswers(input: {
  userId: string;
  plan: FullMockPlan;
  skill: FullMockSkill;
  timeRemainingSec?: number;
  answers: AnswerMap;
  submit?: boolean;
}) {
  const testIds = planTestIds(input.plan, input.skill);
  const grouped = await answersByTest(input.skill, testIds, input.answers);
  const attemptIds: string[] = [];
  let rawScore = 0;
  let totalQuestions = 0;

  // One part after another: each runs its own transaction.
  for (const testId of testIds) {
    const args = {
      userId: input.userId,
      testId,
      timeRemainingSec: input.timeRemainingSec,
      answers: grouped.get(testId) ?? {},
    };
    if (input.submit) {
      const result =
        input.skill === "LISTENING"
          ? await submitListeningAttempt(args)
          : await submitReadingAttempt(args);
      attemptIds.push(result.attempt.id);
      rawScore += result.rawScore;
      totalQuestions += result.totalQuestions;
    } else {
      const attempt =
        input.skill === "LISTENING"
          ? await saveListeningAttempt(args)
          : await saveReadingAttempt(args);
      attemptIds.push(attempt.id);
    }
  }

  return { attemptId: attemptIds.join(","), rawScore, totalQuestions };
}
