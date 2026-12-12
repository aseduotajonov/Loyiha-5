/**
 * Shapes a scored listening/reading attempt into the plain data the result and
 * answer-analysis screens share, so the eight result/review routes map their
 * Prisma payload the same way.
 */
import { displayTestTitle } from "@/lib/format";


export type AnalysisSkill = "Listening" | "Reading";
export type AnswerStatus = "CORRECT" | "INCORRECT" | "SKIPPED";

export type AnalysisOption = {
  id: string;
  label: string;
  text: string;
  isCorrect: boolean;
};

export type AnalysisQuestion = {
  id: string;
  number: number;
  prompt: string;
  questionType: string;
  correctAnswer: string | null;
  explanation: string | null;
  passageId: string | null;
  options: AnalysisOption[];
};

export type AnalysisSection = {
  id: string;
  order: number;
  title: string;
  passages: { id: string; title: string; content: string }[];
  audio: {
    url: string;
    startSec: number;
    durationSec: number | null;
    transcript: string | null;
  } | null;
  questions: AnalysisQuestion[];
};

export type AnalysisAnswer = {
  questionId: string;
  textAnswer: string | null;
  selectedOptionId: string | null;
  isCorrect: boolean | null;
  markedForReview: boolean;
};

export type AttemptAnalysis = {
  attemptId: string;
  testId: string;
  testTitle: string;
  completedAt: string | null;
  durationMinutes: number;
  timeRemainingSec: number | null;
  totalScore: number;
  bandScore: number | null;
  summary: string | null;
  sections: AnalysisSection[];
  answers: AnalysisAnswer[];
};

type AttemptInput = {
  id: string;
  testId: string;
  completedAt?: Date | null;
  updatedAt?: Date | null;
  timeRemainingSec: number | null;
  test: {
    title: string;
    durationMinutes?: number | null;
    sections: {
      id: string;
      order: number;
      title: string;
      readingPassages?: { id: string; title: string; content: string; order: number }[];
      listeningAudio?: {
        audioUrl: string;
        startSec: number | null;
        durationSec: number | null;
        transcript: string | null;
      } | null;
      questions: {
        id: string;
        prompt: string;
        questionType: string;
        correctAnswer: string | null;
        explanation: string | null;
        readingPassageId?: string | null;
        options: { id: string; text: string; isCorrect: boolean; order: number }[];
      }[];
    }[];
  };
  result: {
    totalScore: number | null;
    bandScore: number | null;
    summary: string | null;
  } | null;
  answers: {
    questionId: string;
    textAnswer: string | null;
    selectedOptionId: string | null;
    isCorrect: boolean | null;
    markedForReview: boolean | null;
  }[];
};

export function buildAttemptAnalysis(
  attempt: AttemptInput,
  fallbackDurationMinutes: number,
): AttemptAnalysis {
  let number = 0;
  const sections = attempt.test.sections.map((section) => ({
    id: section.id,
    order: section.order,
    title: section.title,
    passages: [...(section.readingPassages ?? [])]
      .sort((a, b) => a.order - b.order)
      .map((passage) => ({ id: passage.id, title: passage.title, content: passage.content })),
    audio: section.listeningAudio
      ? {
          url: section.listeningAudio.audioUrl,
          startSec: section.listeningAudio.startSec ?? 0,
          durationSec: section.listeningAudio.durationSec,
          transcript: section.listeningAudio.transcript,
        }
      : null,
    questions: section.questions.map((question) => {
      number += 1;
      return {
        id: question.id,
        number,
        prompt: question.prompt,
        questionType: question.questionType,
        correctAnswer: question.correctAnswer,
        explanation: question.explanation,
        passageId: question.readingPassageId ?? null,
        options: [...question.options]
          .sort((a, b) => a.order - b.order)
          .map((option, index) => ({
            id: option.id,
            label: optionLabel(index),
            text: option.text,
            isCorrect: option.isCorrect,
          })),
      };
    }),
  }));

  return {
    attemptId: attempt.id,
    testId: attempt.testId,
    testTitle: displayTestTitle(attempt.test.title),
    completedAt: (attempt.completedAt ?? attempt.updatedAt)?.toISOString() ?? null,
    durationMinutes: attempt.test.durationMinutes ?? fallbackDurationMinutes,
    timeRemainingSec: attempt.timeRemainingSec,
    totalScore: attempt.result?.totalScore ?? 0,
    bandScore: attempt.result?.bandScore ?? null,
    summary: attempt.result?.summary ?? null,
    sections,
    answers: attempt.answers.map((answer) => ({
      questionId: answer.questionId,
      textAnswer: answer.textAnswer,
      selectedOptionId: answer.selectedOptionId,
      isCorrect: answer.isCorrect,
      markedForReview: Boolean(answer.markedForReview),
    })),
  };
}

export function answerStatus(answer: AnalysisAnswer | undefined): AnswerStatus {
  if (!answer?.textAnswer?.trim() && !answer?.selectedOptionId) return "SKIPPED";
  return answer.isCorrect ? "CORRECT" : "INCORRECT";
}

export function optionLabel(index: number) {
  return String.fromCharCode(65 + index);
}

/** Every accepted form of the correct answer, with option letters resolved to their text. */
export function correctAnswerForms(question: AnalysisQuestion) {
  const fromOptions = question.options.filter((option) => option.isCorrect).map((option) => option.text);
  const raw = (question.correctAnswer ?? "")
    .split(/\s*\|\s*/)
    .map((value) => value.trim())
    .filter(Boolean);
  const resolved = raw.map((value) => {
    const option = question.options.find((item) => item.label === value.toUpperCase());
    return option ? option.text : value;
  });
  return [...new Set([...fromOptions, ...resolved])];
}

/** "C · 38 people." for options, "6:30 / 6.30" for accepted variants. */
export function formatCorrectAnswer(question: AnalysisQuestion) {
  const correctOptions = question.options.filter((option) => option.isCorrect);
  if (correctOptions.length) {
    return correctOptions.map((option) => `${option.label} · ${option.text}`).join(", ");
  }
  const raw = question.correctAnswer?.trim();
  if (!raw) return "Not set";
  const option = question.options.find((item) => item.label === raw.toUpperCase());
  if (option) return `${option.label} · ${option.text}`;
  return raw.split(/\s*\|\s*/).join(" / ");
}

export function formatUserAnswer(question: AnalysisQuestion, answer: AnalysisAnswer | undefined) {
  if (answer?.selectedOptionId) {
    const option = question.options.find((item) => item.id === answer.selectedOptionId);
    if (option) return `${option.label} · ${option.text}`;
  }
  const text = answer?.textAnswer?.trim();
  if (!text) return null;
  const option = question.options.find((item) => item.label === text.toUpperCase());
  return option ? `${option.label} · ${option.text}` : text;
}

export function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.max(0, seconds % 60);
  return `${minutes}m ${String(remaining).padStart(2, "0")}s`;
}
