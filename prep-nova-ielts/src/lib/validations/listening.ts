import { z } from "zod";
import {
  getUnsupportedRichMediaPublishMessage,
  isUnsupportedRichMediaQuestionType,
} from "@/lib/question-capabilities";

export const listeningQuestionTypes = [
  "FORM_COMPLETION",
  "NOTE_COMPLETION",
  "TABLE_COMPLETION",
  "SENTENCE_COMPLETION",
  "SHORT_ANSWER",
  "MULTIPLE_CHOICE",
  "MATCHING",
  "MAP_LABELLING",
  "DIAGRAM_LABELLING",
  "PLAN_LABELLING",
] as const;

export const difficultyLevels = ["EASY", "MEDIUM", "HARD"] as const;

export const listeningOptionSchema = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(1, "Option text is required."),
  isCorrect: z.boolean().default(false),
  order: z.number().int().min(1),
});

export const listeningQuestionSchema = z.object({
  id: z.string().optional(),
  prompt: z.string().trim().min(1, "Question prompt is required."),
  questionType: z.enum(listeningQuestionTypes),
  difficulty: z.enum(difficultyLevels),
  correctAnswer: z.string().trim().min(1, "Correct answer is required."),
  explanation: z.string().trim().optional().nullable(),
  order: z.number().int().min(1),
  options: z.array(listeningOptionSchema).default([]),
});

export const listeningPartSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Part title is required."),
  instructions: z.string().trim().min(1, "Instructions are required."),
  order: z.number().int().min(1).max(4),
  durationMinutes: z.number().int().min(1).max(20).optional().nullable(),
  audioTitle: z.string().trim().optional().nullable(),
  audioUrl: z.string().trim().min(1, "Audio URL is required."),
  durationSec: z.number().int().min(1).optional().nullable(),
  transcript: z.string().trim().optional().nullable(),
  questions: z.array(listeningQuestionSchema).min(1),
});

export const listeningTestSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required."),
    slug: z.string().trim().optional().nullable(),
    description: z.string().trim().optional().nullable(),
    durationMinutes: z.number().int().min(1).max(90).default(30),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
    parts: z.array(listeningPartSchema).length(4, "Listening tests must have 4 parts."),
  })
  .superRefine((test, context) => {
    if (test.status !== "PUBLISHED") return;

    test.parts.forEach((part, partIndex) => {
      part.questions.forEach((question, questionIndex) => {
        if (!isUnsupportedRichMediaQuestionType(question.questionType)) return;

        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: getUnsupportedRichMediaPublishMessage(question.questionType),
          path: ["parts", partIndex, "questions", questionIndex, "questionType"],
        });
      });
    });
  });

export const listeningAttemptSaveSchema = z.object({
  attemptId: z.string().optional().nullable(),
  currentQuestionIndex: z.number().int().min(0).optional(),
  timeRemainingSec: z.number().int().min(0).optional(),
  answers: z.record(
    z.string(),
    z.object({
      value: z.string().optional().nullable(),
      selectedOptionId: z.string().optional().nullable(),
      markedForReview: z.boolean().optional(),
    }),
  ),
});
