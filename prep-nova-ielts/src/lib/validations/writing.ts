import { z } from "zod";

export const writingTaskSchema = z.object({
  title: z.string().trim().min(3, "Title is required.").max(160),
  prompt: z.string().trim().min(20, "Prompt is required.").max(20000),
  taskType: z.enum(["TASK_1", "TASK_2"]),
  category: z.string().trim().min(1, "Category is required.").max(120),
  topic: z.string().trim().max(160).optional().nullable(),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  imageUrl: z.string().trim().max(2000).optional().nullable(),
  modelAnswer: z.string().trim().max(50000).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  wordMin: z.number().int().min(1).max(1000).optional().nullable(),
});

export const writingDraftSchema = z.object({
  writingTaskId: z.string().min(1).max(128),
  content: z.string().max(100000).default(""),
  timeSpentSec: z.number().int().min(0).max(86400).optional().nullable(),
});

export const writingSubmitSchema = z
  .object({
    writingTaskId: z.string().min(1).max(128),
    submissionId: z.string().min(1).max(128).optional().nullable(),
    content: z.string().trim().max(100000),
    timeSpentSec: z.number().int().min(0).max(86400).optional().nullable(),
  })
  .refine((value) => value.content.split(/\s+/).filter(Boolean).length >= 30, {
    path: ["content"],
    message: "Write at least 30 words before submitting.",
  });
