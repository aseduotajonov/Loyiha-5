import { NextResponse } from "next/server";

/**
 * Cloudflare Turnstile bot protection. It is enabled only when both keys are set,
 * so local development and tests keep working without a Cloudflare account.
 */
export function isCaptchaEnabled() {
  return Boolean(
    process.env.TURNSTILE_SECRET_KEY?.trim() &&
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim(),
  );
}

export function readCaptchaToken(body: unknown) {
  if (!body || typeof body !== "object" || !("captchaToken" in body)) return "";
  const value = (body as { captchaToken?: unknown }).captchaToken;
  return typeof value === "string" ? value.slice(0, 4096) : "";
}

export async function verifyCaptcha(token: string, ip?: string) {
  if (!isCaptchaEnabled()) return { ok: true as const };
  if (!token) return { ok: false as const };

  const form = new URLSearchParams({
    secret: process.env.TURNSTILE_SECRET_KEY ?? "",
    response: token,
  });
  if (ip && ip !== "unknown") form.set("remoteip", ip);

  try {
    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: form,
        signal: AbortSignal.timeout(10_000),
      },
    );
    const result = (await response.json().catch(() => null)) as {
      success?: boolean;
    } | null;
    return { ok: Boolean(result?.success) } as { ok: boolean };
  } catch (error) {
    console.error("Captcha verification failed", error);
    return { ok: false as const };
  }
}

export function captchaFailed() {
  return NextResponse.json(
    { error: "Complete the security check and try again." },
    { status: 400 },
  );
}
