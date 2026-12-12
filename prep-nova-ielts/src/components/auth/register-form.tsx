"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, ReactNode, useState } from "react";
import { Captcha, captchaEnabled } from "@/components/auth/captcha";
import { PasswordInput } from "@/components/auth/password-input";
import { ResendVerification } from "@/components/auth/resend-verification";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

export function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaReset, setCaptchaReset] = useState(0);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [accountExists, setAccountExists] = useState(false);

  if (pendingEmail) {
    return (
      <div className="grid gap-4">
        <p
          className="rounded-md bg-success-subtle p-3 text-sm text-success"
          role="status"
        >
          Almost done. We sent a confirmation link to{" "}
          <strong>{pendingEmail}</strong>. Open it to activate your account,
          then sign in.
        </p>
        <p className="text-xs leading-5 text-muted-foreground">
          The link expires in 24 hours. Check the spam folder if you do not see
          the email.
        </p>
        <ResendVerification defaultEmail={pendingEmail} />
        <Link
          className="text-sm font-medium text-primary hover:underline"
          href={withCallback("/login", searchParams.get("callbackUrl"))}
        >
          Go to login
        </Link>
      </div>
    );
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setAccountExists(false);

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    const localErrors = validate(name, email, password);
    setFieldErrors(localErrors);
    if (Object.keys(localErrors).length > 0) return;

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          captchaToken,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        issues?: Record<string, string[] | undefined>;
        verificationRequired?: boolean;
      } | null;
      setCaptchaReset((value) => value + 1);

      if (!response.ok) {
        const issues = payload?.issues;
        if (issues && Object.keys(issues).length > 0) {
          setFieldErrors({
            name: issues.name?.[0],
            email: issues.email?.[0] ? "Enter a valid email address." : undefined,
            password: issues.password?.[0],
          });
          return;
        }
        setAccountExists(response.status === 409);
        setError(payload?.error ?? "Unable to create account.");
        return;
      }

      if (payload?.verificationRequired) {
        setPendingEmail(email);
        return;
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result?.ok || result.error) {
        router.push(withCallback("/login", searchParams.get("callbackUrl")));
        return;
      }

      const callbackUrl = getSafePostAuthPath(
        searchParams.get("callbackUrl"),
        null,
      );
      router.push(
        callbackUrl
          ? `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`
          : "/onboarding",
      );
    } catch {
      setError(
        "Unable to create the account. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  const loginHref = withCallback("/login", searchParams.get("callbackUrl"));

  return (
    <form className="grid gap-4" onSubmit={onSubmit} aria-busy={loading} noValidate>
      <Field label="Name" error={fieldErrors.name}>
        <Input
          name="name"
          autoComplete="name"
          placeholder="Your name"
          autoFocus
          minLength={2}
          aria-invalid={Boolean(fieldErrors.name)}
          required
        />
      </Field>
      <Field label="Email" error={fieldErrors.email}>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(fieldErrors.email)}
          required
        />
      </Field>
      <Field
        label="Password"
        error={fieldErrors.password}
        hint="At least 8 characters."
      >
        <PasswordInput
          name="password"
          autoComplete="new-password"
          minLength={8}
          aria-invalid={Boolean(fieldErrors.password)}
          required
        />
      </Field>
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
          {accountExists ? (
            <>
              {" "}
              <Link className="font-medium underline" href={loginHref}>
                Sign in instead
              </Link>
            </>
          ) : null}
        </p>
      ) : null}
      <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
      <Button
        type="submit"
        disabled={loading || (captchaEnabled && !captchaToken)}
      >
        {loading ? "Creating account..." : "Create account"}
      </Button>
      <p className="text-center text-xs leading-5 text-muted-foreground">
        By signing up you agree to the{" "}
        <Link className="underline hover:text-foreground" href="/terms">
          Terms
        </Link>{" "}
        and{" "}
        <Link className="underline hover:text-foreground" href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link className="font-medium text-primary hover:underline" href={loginHref}>
          Sign in
        </Link>
      </p>
    </form>
  );
}

function Field({
  label,
  error,
  hint,
  children,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="grid gap-2 text-sm font-medium">
      {label}
      {children}
      {error ? (
        <span className="text-xs font-normal text-destructive">{error}</span>
      ) : hint ? (
        <span className="text-xs font-normal text-muted-foreground">{hint}</span>
      ) : null}
    </label>
  );
}

type FieldErrors = { name?: string; email?: string; password?: string };

function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (name.length < 2) errors.name = "Enter your name (at least 2 characters).";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (password.length < 8) errors.password = "Use at least 8 characters.";
  return errors;
}

function withCallback(pathname: string, callbackUrl: string | null) {
  const safeValue = getSafePostAuthPath(callbackUrl, null);
  return safeValue
    ? `${pathname}?callbackUrl=${encodeURIComponent(safeValue)}`
    : pathname;
}
