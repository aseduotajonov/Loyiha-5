"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { FormEvent, useState } from "react";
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
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email"));
    const password = String(formData.get("password"));

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(formData.get("name")),
          email,
          password,
          captchaToken,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        verificationRequired?: boolean;
      } | null;
      setCaptchaReset((value) => value + 1);

      if (!response.ok) {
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

  return (
    <form className="grid gap-4" onSubmit={onSubmit} aria-busy={loading}>
      <label className="grid gap-2 text-sm font-medium">
        Name
        <Input
          name="name"
          autoComplete="name"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "register-error" : undefined}
          required
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Email
        <Input
          name="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "register-error" : undefined}
          required
        />
      </label>
      <label className="grid gap-2 text-sm font-medium">
        Password
        <PasswordInput
          name="password"
          autoComplete="new-password"
          minLength={8}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? "password-rules register-error" : "password-rules"
          }
          required
        />
      </label>
      <p
        id="password-rules"
        className="-mt-2 text-xs leading-5 text-muted-foreground"
      >
        Use at least 8 characters. Password managers and pasted passwords are
        supported.
      </p>
      {error ? (
        <p
          id="register-error"
          className="text-sm text-destructive"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      <Captcha onToken={setCaptchaToken} resetKey={captchaReset} />
      <Button
        type="submit"
        disabled={loading || (captchaEnabled && !captchaToken)}
      >
        {loading ? "Creating account..." : "Register"}
      </Button>
      <p className="text-xs leading-5 text-muted-foreground">
        By creating an account, you agree to the{" "}
        <Link className="underline hover:text-foreground" href="/terms">
          Terms
        </Link>{" "}
        and acknowledge the{" "}
        <Link className="underline hover:text-foreground" href="/privacy">
          Privacy Policy
        </Link>
        .
      </p>
      <p className="text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          className="font-medium text-primary hover:underline"
          href={withCallback("/login", searchParams.get("callbackUrl"))}
        >
          Login
        </Link>
      </p>
    </form>
  );
}

function withCallback(pathname: string, callbackUrl: string | null) {
  const safeValue = getSafePostAuthPath(callbackUrl, null);
  return safeValue
    ? `${pathname}?callbackUrl=${encodeURIComponent(safeValue)}`
    : pathname;
}
