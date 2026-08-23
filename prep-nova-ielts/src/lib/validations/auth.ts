import { z } from "zod";

const email = z.string().trim().email().toLowerCase();
const password = z.string().min(8, "Password must be at least 8 characters.");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters."),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Password is required."),
});

export const forgotPasswordSchema = z.object({
  email,
});

export const resetPasswordSchema = z.object({
  email,
  token: z.string().min(32, "Reset token is invalid."),
  password,
});
