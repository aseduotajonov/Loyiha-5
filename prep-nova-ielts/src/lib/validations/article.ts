import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((value) => value || null);

/** Accepts an absolute http(s) URL or a site-relative path such as /uploads/x.png. */
const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .optional()
  .nullable()
  .transform((value) => value || null)
  .refine(
    (value) => !value || /^https?:\/\//i.test(value) || value.startsWith("/"),
    {
      message: "Use a full http(s) link or a path that starts with /.",
    },
  );

export const articleSchema = z
  .object({
    title: z.string().trim().min(3, "Title is required.").max(160),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use lowercase letters, numbers and hyphens.",
      )
      .optional()
      .or(z.literal("").transform(() => undefined)),
    excerpt: z.string().trim().min(10, "Write a short summary.").max(300),
    body: z
      .string()
      .trim()
      .min(50, "The article body is too short.")
      .max(100000),
    category: z.string().trim().min(1, "Category is required.").max(80),
    skill: z
      .enum(["LISTENING", "READING", "WRITING", "SPEAKING"])
      .optional()
      .nullable()
      .or(z.literal("").transform(() => null)),
    coverImageUrl: optionalUrl,
    sourceName: optionalText(160),
    sourceUrl: optionalUrl,
    license: optionalText(120),
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).default("DRAFT"),
  })
  .refine((value) => !value.sourceUrl || value.sourceName, {
    path: ["sourceName"],
    message: "Name the original publisher when you add a source link.",
  });

export type ArticleInput = z.infer<typeof articleSchema>;
