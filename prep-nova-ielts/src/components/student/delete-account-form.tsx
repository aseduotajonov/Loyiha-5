"use client";

import { signOut } from "next-auth/react";
import { FormEvent, useState } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DeleteAccountForm({
  email,
  hasPassword,
}: {
  email: string;
  hasPassword: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmEmail: String(form.get("confirmEmail") ?? ""),
          password: hasPassword
            ? String(form.get("password") ?? "")
            : undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setError(payload?.error ?? "The account could not be deleted.");
        return;
      }
      await signOut({ callbackUrl: "/?account=deleted" });
    } catch {
      setError("Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <Button type="button" variant="destructive" onClick={() => setOpen(true)}>
        Delete account
      </Button>
    );
  }

  return (
    <form className="grid max-w-md gap-3" onSubmit={onSubmit}>
      <p className="text-sm leading-6 text-muted-foreground">
        This permanently deletes your profile, test attempts, Writing and
        Speaking submissions, study plans, vocabulary and mistakes. Active paid
        subscriptions are cancelled. This cannot be undone.
      </p>
      <label className="grid gap-1.5 text-sm font-medium">
        Type <span className="font-mono">{email}</span> to confirm
        <Input name="confirmEmail" type="email" autoComplete="off" required />
      </label>
      {hasPassword ? (
        <label className="grid gap-1.5 text-sm font-medium">
          Password
          <PasswordInput
            name="password"
            autoComplete="current-password"
            required
          />
        </label>
      ) : null}
      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={loading}>
          {loading ? "Deleting..." : "Delete permanently"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          disabled={loading}
          onClick={() => setOpen(false)}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
