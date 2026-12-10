"use client";

import { useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

const oauthErrors: Record<string, string> = {
  OAuthAccountNotLinked:
    "This email is already linked to another sign-in method.",
  OAuthSignin: "Google sign-in could not start. Try again.",
  OAuthCallback: "Google sign-in was cancelled or failed. Try again.",
  AccessDenied:
    "This account cannot sign in. Contact support if you think this is a mistake.",
  Callback: "Google sign-in failed. Try again.",
};

export function GoogleSignIn({
  label = "Continue with Google",
}: {
  label?: string;
}) {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(false);
  const error = oauthErrors[searchParams.get("error") ?? ""];

  return (
    <div className="grid gap-3">
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <Button
        type="button"
        variant="secondary"
        disabled={loading}
        onClick={() => {
          setLoading(true);
          const callbackUrl = getSafePostAuthPath(
            searchParams.get("callbackUrl"),
            null,
          );
          void signIn("google", { callbackUrl: callbackUrl ?? "/dashboard" });
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="mr-2 h-4 w-4">
          <path
            fill="#EA4335"
            d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.1 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z"
          />
        </svg>
        {loading ? "Redirecting..." : label}
      </Button>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or use email
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  );
}
