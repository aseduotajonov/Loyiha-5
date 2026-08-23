import { z } from "zod";

export const adminUserUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional().nullable(),
    role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).optional(),
    status: z.enum(["ACTIVE", "BANNED"]).optional(),
    planId: z.string().min(1).max(128).optional().nullable(),
    subscriptionStatus: z.enum(["ACTIVE", "TRIALING"]).optional(),
    manualAccessDays: z.number().int().min(1).max(3650).optional().nullable(),
  })
  .refine((value) => Object.values(value).some((item) => item !== undefined), {
    message: "At least one user field must be provided.",
  })
  .refine(
    (value) =>
      value.planId !== undefined ||
      (value.subscriptionStatus === undefined && value.manualAccessDays === undefined),
    {
      message: "Manual access settings require a plan selection.",
      path: ["planId"],
    },
  );
