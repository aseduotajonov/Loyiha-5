"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { ResendVerification } from "@/components/auth/resend-verification";
import { AUTH_ERRORS } from "@/constants/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMounted } from "@/hooks/use-mounted";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const ready = useMounted();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const accountDisabled = searchParams.get("error") === "AccountDisabled";
  const resetSuccessful = searchParams.get("reset") === "success";
  const emailVerified = searchParams.get("verified") === "1";
  const showDemoAccounts = process.env.NODE_ENV !== "production";
  const formError =
    error ??
    (accountDisabled
      ? "This account is disabled. Contact support if you think this is a mistake."
      : null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    await loginWithCredentials(
      String(formData.get("email")),
      String(formData.get("password")),
    );
  }

  async function loginWithCredentials(email: string, password: string) {
    setError(null);
    setUnverifiedEmail(null);
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result?.ok || result.error) {
        if (result?.error === AUTH_ERRORS.emailNotVerified) {
          setUnverifiedEmail(email);
          setError(
            "Confirm your email before signing in. Check your inbox for the link.",
          );
        } else if (result?.error === AUTH_ERRORS.tooManyAttempts) {
          setError("Too many sign-in attempts. Wait 15 minutes and try again.");
        } else {
          setError("Invalid email or password.");
        }
        return;
      }

      const callbackUrl = getSafePostAuthPath(
        searchParams.get("callbackUrl"),
        null,
      );
      const authenticatedSession = await readAuthenticatedSession();
      if (!authenticatedSession) {
        router.replace(withCallback("/login", callbackUrl));
        router.refresh();
        return;
      }

      if (
        authenticatedSession.role !== "ADMIN" &&
        !authenticatedSession.onboardingCompleted
      ) {
        router.replace(
          callbackUrl
            ? `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`
            : "/onboarding",
        );
      } else {
        router.replace(
          callbackUrl ??
            (authenticatedSession.role === "ADMIN" ? "/admin" : "/dashboard"),
        );
      }
    } catch {
      setError(
        "Sign in could not be completed. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <form
        className="grid gap-4"
        method="post"
        onSubmit={onSubmit}
        aria-busy={!ready || loading}
      >
        <label className="grid gap-2 text-sm font-medium">
          Email
          <Input
            name="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? "login-error" : undefined}
            disabled={!ready || loading}
            required
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Password
          <PasswordInput
            name="password"
            autoComplete="current-password"
            aria-invalid={Boolean(formError)}
            aria-describedby={formError ? "login-error" : undefined}
            disabled={!ready || loading}
            required
          />
        </label>
        {resetSuccessful ? (
          <p
            className="rounded-md bg-success-subtle p-3 text-sm text-success"
            role="status"
          >
            Password updated. Sign in with your new password.
          </p>
        ) : null}
        {emailVerified && !formError ? (
          <p
            className="rounded-md bg-success-subtle p-3 text-sm text-success"
            role="status"
          >
            Email confirmed. Sign in to start.
          </p>
        ) : null}
        {formError ? (
          <p id="login-error" className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <Button type="submit" disabled={!ready || loading}>
          {loading ? "Signing in..." : "Sign in"}
        </Button>
        {showDemoAccounts ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="secondary"
              disabled={!ready || loading}
              onClick={() =>
                loginWithCredentials("admin@prepnova.test", "AdminPass123!")
              }
            >
              Demo admin
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={!ready || loading}
              onClick={() =>
                loginWithCredentials("student@prepnova.test", "StudentPass123!")
              }
            >
              Demo student
            </Button>
          </div>
        ) : null}
        <div className="flex flex-wrap justify-between gap-3 text-sm text-muted-foreground">
          <Link
            className="hover:text-foreground"
            href={withCallback(
              "/forgot-password",
              searchParams.get("callbackUrl"),
            )}
          >
            Forgot password?
          </Link>
          <Link
            className="hover:text-foreground"
            href={withCallback("/register", searchParams.get("callbackUrl"))}
          >
            Create account
          </Link>
        </div>
      </form>
      {unverifiedEmail ? (
        <div className="mt-4">
          <ResendVerification defaultEmail={unverifiedEmail} />
        </div>
      ) : null}
    </>
  );
}

async function readAuthenticatedSession() {
  try {
    const response = await fetch("/api/auth/session", { cache: "no-store" });
    if (!response.ok) return null;
    const session = (await response.json()) as {
      user?: { id?: string; role?: string; onboardingCompleted?: boolean };
    };
    return session.user?.id ? session.user : null;
  } catch {
    return null;
  }
}

function withCallback(pathname: string, callbackUrl: string | null) {
  const safeValue = getSafePostAuthPath(callbackUrl, null);
  return safeValue
    ? `${pathname}?callbackUrl=${encodeURIComponent(safeValue)}`
    : pathname;
}
