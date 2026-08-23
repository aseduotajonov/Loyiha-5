import { z } from "zod";

const optionalText = (max: number) => z.string().trim().max(max).optional().nullable();

export const vocabularyItemSchema = z.object({
  word: z.string().trim().min(1, "Word is required.").max(100),
  meaning: z.string().trim().min(2, "Definition is required.").max(1000),
  example: optionalText(3000),
  topic: optionalText(120),
  synonyms: z.array(z.string().trim().min(1).max(100)).max(20).default([]),
  collocations: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  skill: z.enum(["LISTENING", "READING", "WRITING", "SPEAKING"]).optional().nullable(),
  source: optionalText(120),
});

export const vocabularyReviewSchema = z.object({
  rating: z.enum(["AGAIN", "HARD", "GOOD", "EASY"]),
});

export const dailyTaskStatusSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "DONE", "SKIPPED"]),
});

export const mistakeStatusSchema = z.object({
  status: z.enum(["OPEN", "REVIEWING", "RESOLVED"]),
});
