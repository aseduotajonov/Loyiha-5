import { z } from "zod";

export const checkoutSchema = z.object({
  planSlug: z.enum(["basic", "premium"]),
  couponCode: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .transform((value) => value.toUpperCase())
    .optional(),
  provider: z.enum(["stripe", "payme", "click"]).optional(),
});
