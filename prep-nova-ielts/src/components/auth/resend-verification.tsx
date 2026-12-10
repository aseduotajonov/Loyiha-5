"use client";

import { FormEvent, useState } from "react";
import { Captcha, captchaEnabled } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ResendVerification({
  defaultEmail = "",
}: {
  defaultEmail?: string;
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, captchaToken }),
      });
      const payload = (await response.json().catch(() => null)) as {
        message?: string;
        error?: string;
      } | null;
      setCaptchaReset((value) => value + 1);
      if (!response.ok) {
        setError(payload?.error ?? "The confirmation email could not be sent.");
        return;
      }
      setMessage(payload?.message ?? "A new confirmation link has been sent.");
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-3 rounded-md border p-3" onSubmit={onSubmit}>
      <p className="text-sm font-medium">Send a new confirmation link</p>
      <Input
        type="email"
        name="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        required
      />
      <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-success" role="status">
          {message}
        </p>
      ) : null}
      <Button
        type="submit"
        variant="secondary"
        disabled={loading || (captchaEnabled && !captchaToken)}
      >
        {loading ? "Sending..." : "Resend confirmation email"}
      </Button>
    </form>
  );
}
