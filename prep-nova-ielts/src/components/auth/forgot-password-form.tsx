"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { Captcha, captchaEnabled } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

type ForgotResponse = {
  message?: string;
  resetUrl?: string;
  error?: string;
};

export function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const [message, setMessage] = useState<string | null>(null);
  const [resetUrl, setResetUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setResetUrl(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const callbackUrl = getSafePostAuthPath(
      searchParams.get("callbackUrl"),
      null,
    );
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(formData.get("email")),
          callbackUrl,
          captchaToken,
        }),
      });
      const payload = (await response
        .json()
        .catch(() => null)) as ForgotResponse | null;
      setCaptchaReset((value) => value + 1);

      if (!response.ok) {
        setError(payload?.error ?? "Unable to create the reset request.");
        return;
      }

      setMessage(
        payload?.message ?? "If the email exists, a reset link will be sent.",
      );
      setResetUrl(payload?.resetUrl ?? null);
    } catch {
      setError(
        "The reset request could not be sent. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit} aria-busy={loading}>
      <label className="grid gap-2 text-sm font-medium">
        Email
        <Input
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "forgot-password-error" : undefined}
          required
        />
      </label>
      {error ? (
        <p
          id="forgot-password-error"
          className="text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p
          className="rounded-md bg-success-subtle p-3 text-sm text-success"
          role="status"
        >
          {message}
        </p>
      ) : null}
      {resetUrl ? (
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href={resetUrl}
        >
          Open development reset link
        </Link>
      ) : null}
      <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
      <Button
        type="submit"
        disabled={loading || (captchaEnabled && !captchaToken)}
      >
        {loading ? "Creating reset link..." : "Send reset link"}
      </Button>
      <Link
        className="text-sm text-muted-foreground hover:text-foreground"
        href={withCallback("/login", searchParams.get("callbackUrl"))}
      >
        Back to login
      </Link>
    </form>
  );
}

function withCallback(pathname: string, callbackUrl: string | null) {
  const safeValue = getSafePostAuthPath(callbackUrl, null);
  return safeValue
    ? `${pathname}?callbackUrl=${encodeURIComponent(safeValue)}`
    : pathname;
}
