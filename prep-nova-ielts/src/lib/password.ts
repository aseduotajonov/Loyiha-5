import { createHash, randomBytes } from "node:crypto";
import { hash } from "bcryptjs";

const PASSWORD_SALT_ROUNDS = 12;

export function hashPassword(password: string) {
  return hash(password, PASSWORD_SALT_ROUNDS);
}

export function createResetToken() {
  const rawToken = randomBytes(32).toString("hex");
  const hashedToken = hashResetToken(rawToken);

  return { rawToken, hashedToken };
}

export function hashResetToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
