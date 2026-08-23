import { z } from "zod";

const optionalSeconds = z
  .number()
  .int()
  .min(0)
  .max(24 * 60 * 60)
  .optional()
  .nullable();

export const mockAttemptSchema = z.object({
  testId: z.string().min(1),
  currentSectionIndex: z.number().int().min(0).max(20).optional(),
  timeRemainingSec: optionalSeconds,
  answers: z
    .record(
      z.string(),
      z.object({
        value: z.string().max(10_000).optional().nullable(),
        selectedOptionId: z.string().max(200).optional().nullable(),
        markedForReview: z.boolean().optional(),
      }),
    )
    .optional(),
  writing: z
    .object({
      taskId: z.string().min(1),
      content: z.string().max(100_000),
      timeSpentSec: optionalSeconds,
    })
    .optional()
    .nullable(),
  speaking: z
    .object({
      questionId: z.string().min(1),
      transcript: z.string().max(100_000).optional().nullable(),
      audioUrl: z.string().max(2_048).optional().nullable(),
      durationSec: optionalSeconds,
      preparationSec: optionalSeconds,
    })
    .optional()
    .nullable(),
});
