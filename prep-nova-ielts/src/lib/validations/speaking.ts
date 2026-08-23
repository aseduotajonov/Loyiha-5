import { z } from "zod";

export const speakingQuestionSchema = z.object({
  title: z.string().trim().min(3, "Title is required.").max(120),
  prompt: z.string().trim().min(10, "Question prompt is required.").max(4000),
  cuePoints: z.array(z.string().trim().min(1).max(240)).max(8).default([]),
  topic: z.string().trim().max(120).optional().nullable(),
  part: z.number().int().min(1).max(3),
  difficulty: z.enum(["EASY", "MEDIUM", "HARD"]).default("MEDIUM"),
  sampleAnswer: z.string().trim().max(12000).optional().nullable(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  preparationSeconds: z.number().int().min(0).max(180).optional().nullable(),
  answerSeconds: z.number().int().min(15).max(300).optional().nullable(),
});

export const speakingRecordingMetadataSchema = z.object({
  speakingQuestionId: z.string().min(1).max(128),
  submissionId: z.string().min(1).max(128).optional().nullable(),
  durationSec: z.number().int().min(0).max(600).optional().nullable(),
  preparationSec: z.number().int().min(0).max(300).optional().nullable(),
});

export const speakingSubmitSchema = z
  .object({
    speakingQuestionId: z.string().min(1).max(128),
    submissionId: z.string().min(1).max(128).optional().nullable(),
    audioUrl: z.string().trim().max(2000).optional().nullable(),
    transcript: z.string().trim().max(30000).optional().nullable(),
    durationSec: z.number().int().min(0).max(600).optional().nullable(),
    preparationSec: z.number().int().min(0).max(300).optional().nullable(),
  })
  .refine((value) => Boolean(value.audioUrl || value.transcript), {
    message: "Record audio or enter a transcript before submitting.",
  });
