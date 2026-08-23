"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

type ResetPasswordFormProps = {
  email?: string;
  token?: string;
  callbackUrl?: string;
};

export function ResetPasswordForm({ email = "", token = "", callbackUrl }: ResetPasswordFormProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password"));
    if (password !== String(formData.get("confirmPassword"))) {
      setError("Passwords do not match.");
      setLoading(false);
      return;
    }

    try {
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token, password }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "This reset link is invalid or has expired.");
        return;
      }

      const safeCallback = getSafePostAuthPath(callbackUrl, null);
      const params = new URLSearchParams({ reset: "success" });
      if (safeCallback) params.set("callbackUrl", safeCallback);
      router.replace(`/login?${params.toString()}`);
    } catch {
      setError("The password could not be reset. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!email || !token) {
    return (
      <div className="grid gap-4" role="status">
        <p className="rounded-md border border-warning/30 bg-warning-subtle p-4 text-sm leading-6 text-warning">
          This reset link is incomplete or no longer valid. Request a new link to continue.
        </p>
        <Button asChild>
          <Link href={withCallback("/forgot-password", callbackUrl)}>Request a new reset link</Link>
        </Button>
        <Link
          className="text-sm text-muted-foreground hover:text-foreground"
          href={withCallback("/login", callbackUrl)}
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form className="grid gap-4" onSubmit={onSubmit} aria-busy={loading}>
      <p className="text-sm text-muted-foreground">
        Resetting the password for{" "}
        <strong className="font-semibold text-foreground">{email}</strong>
      </p>
      <label className="grid gap-2 text-sm font-medium">
        New password
        <PasswordInput
          name="password"
          autoComplete="new-password"
          minLength={8}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "reset-password-error" : undefined}
          required
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Confirm new password
        <PasswordInput
          name="confirmPassword"
          autoComplete="new-password"
          minLength={8}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "reset-password-error" : undefined}
          required
        />
      </label>
      {error ? (
        <p id="reset-password-error" className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button type="submit" disabled={loading}>
        {loading ? "Resetting password..." : "Reset password"}
      </Button>
      <Link
        className="text-sm text-muted-foreground hover:text-foreground"
        href={withCallback("/login", callbackUrl)}
      >
        Back to login
      </Link>
    </form>
  );
}

function withCallback(pathname: string, callbackUrl: string | undefined) {
  const safeValue = getSafePostAuthPath(callbackUrl, null);
  return safeValue ? `${pathname}?callbackUrl=${encodeURIComponent(safeValue)}` : pathname;
}
