import { SkillType } from "@prisma/client";
import { z } from "zod";

export const profileUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email: z.string().trim().email().toLowerCase(),
  currentIeltsLevel: z.coerce.number().min(0).max(9).optional().nullable(),
  targetBand: z.coerce.number().min(1).max(9).optional().nullable(),
  examDate: z.string().optional().nullable(),
  weakestSkill: z.nativeEnum(SkillType).optional().nullable(),
  studyTimePerDay: z.coerce.number().int().min(15).max(600).optional().nullable(),
  preferredLanguage: z.string().trim().min(2).optional().nullable(),
  goal: z.string().trim().max(500).optional().nullable(),
});
