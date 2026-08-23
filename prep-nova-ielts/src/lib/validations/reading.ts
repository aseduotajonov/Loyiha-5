import { z } from "zod";
import {
  getUnsupportedRichMediaPublishMessage,
  isUnsupportedRichMediaQuestionType,
} from "@/lib/question-capabilities";

export const readingQuestionTypes = [
  "TRUE_FALSE_NOT_GIVEN",
  "YES_NO_NOT_GIVEN",
  "MATCHING_HEADINGS",
  "MATCHING_INFORMATION",
  "MATCHING_FEATURES",
  "MATCHING_SENTENCE_ENDINGS",
  "SENTENCE_COMPLETION",
  "SUMMARY_COMPLETION",
  "NOTE_COMPLETION",
  "TABLE_COMPLETION",
  "FLOW_CHART_COMPLETION",
  "DIAGRAM_LABELLING",
  "SHORT_ANSWER",
  "MULTIPLE_CHOICE",
] as const;

export const difficultyLevels = ["EASY", "MEDIUM", "HARD"] as const;

export const readingOptionSchema = z.object({
  id: z.string().optional(),
  text: z.string().trim().min(1, "Option text is required."),
  isCorrect: z.boolean().default(false),
  order: z.number().int().min(1),
});

export const readingQuestionSchema = z.object({
  id: z.string().optional(),
  prompt: z.string().trim().min(1, "Question prompt is required."),
  questionType: z.enum(readingQuestionTypes),
  difficulty: z.enum(difficultyLevels),
  correctAnswer: z.string().trim().min(1, "Correct answer is required."),
  explanation: z.string().trim().optional().nullable(),
  order: z.number().int().min(1),
  options: z.array(readingOptionSchema).default([]),
});

export const readingPassageSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1, "Passage title is required."),
  content: z.string().trim().min(80, "Passage content is required."),
  instructions: z.string().trim().min(1, "Instructions are required."),
  order: z.number().int().min(1).max(3),
  durationMinutes: z.number().int().min(1).max(30).optional().nullable(),
  questions: z.array(readingQuestionSchema).min(1),
});

export const readingTestSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required."),
    slug: z.string().trim().optional().nullable(),
    description: z.string().trim().optional().nullable(),
    tags: z.array(z.string().trim().min(1)).default([]),
    durationMinutes: z.number().int().min(1).max(120).default(60),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
    passages: z.array(readingPassageSchema).length(3, "Reading tests must have 3 passages."),
  })
  .superRefine((test, context) => {
    if (test.status !== "PUBLISHED") return;

    test.passages.forEach((passage, passageIndex) => {
      passage.questions.forEach((question, questionIndex) => {
        if (!isUnsupportedRichMediaQuestionType(question.questionType)) return;

        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: getUnsupportedRichMediaPublishMessage(question.questionType),
          path: ["passages", passageIndex, "questions", questionIndex, "questionType"],
        });
      });
    });
  });

export const readingAttemptSaveSchema = z.object({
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
