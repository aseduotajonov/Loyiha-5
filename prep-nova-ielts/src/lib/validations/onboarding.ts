import { SkillType } from "@prisma/client";
import { z } from "zod";

const bandScore = (minimum: number) =>
  z.coerce.number().min(minimum).max(9).multipleOf(0.5, "Use a whole or half band score.");
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid exam date.");

export const onboardingSchema = z.object({
  currentIeltsLevel: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    bandScore(0).optional(),
  ),
  targetBand: bandScore(1),
  examDate: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    isoDate.optional(),
  ),
  weakestSkill: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.nativeEnum(SkillType).optional(),
  ),
  studyTimePerDay: z.preprocess(
    (value) => (value === "" || value == null ? undefined : value),
    z.coerce.number().int().min(15).max(600).optional(),
  ),
  preferredLanguage: z.string().trim().min(2).optional(),
  goal: z.string().trim().max(500).optional(),
});
