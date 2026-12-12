import { z } from "zod";

const email = z.string().trim().email().toLowerCase();
// bcrypt only reads the first 72 bytes, so longer passwords are refused
// instead of being silently truncated.
const password = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be at most 72 characters.",
  );

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(80, "Name must be at most 80 characters."),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required.").max(200),
});

export const forgotPasswordSchema = z.object({
  email,
});

export const resetPasswordSchema = z.object({
  email,
  token: z.string().min(32, "Reset token is invalid."),
  password,
});
