"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ResendVerification } from "@/components/auth/resend-verification";

type State = "pending" | "verified" | "invalid" | "error";

export function VerifyEmailPanel({
  email,
  token,
}: {
  email: string;
  token: string;
}) {
  const [state, setState] = useState<State>(
    email && token ? "pending" : "invalid",
  );
  const [message, setMessage] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (!email || !token || started.current) return;
    started.current = true;

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, token }),
    })
      .then(async (response) => {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        if (response.ok) {
          setState("verified");
          return;
        }
        setMessage(payload?.error ?? null);
        setState(response.status === 400 ? "invalid" : "error");
      })
      .catch(() => setState("error"));
  }, [email, token]);

  if (state === "pending") {
    return (
      <p className="text-sm text-muted-foreground">Confirming your email...</p>
    );
  }

  if (state === "verified") {
    return (
      <div className="grid gap-4">
        <p
          className="rounded-md bg-success-subtle p-3 text-sm text-success"
          role="status"
        >
          Your email is confirmed. You can now sign in.
        </p>
        <Link
          className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          href="/login?verified=1"
        >
          Go to login
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <p className="text-sm text-destructive" role="alert">
        {message ??
          (state === "invalid"
            ? "This link is invalid, expired or already used. If you already confirmed your email, just sign in."
            : "The email could not be confirmed. Try again later.")}
      </p>
      <ResendVerification defaultEmail={email} />
      <Link
        className="text-sm text-muted-foreground hover:text-foreground"
        href="/login"
      >
        Back to login
      </Link>
    </div>
  );
}
