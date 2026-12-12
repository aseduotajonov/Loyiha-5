"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

const bandOptions = ["5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"];

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type OnboardingFormProps = {
  callbackUrl?: string;
};

export function OnboardingForm({ callbackUrl }: OnboardingFormProps) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // Exam dates must be upcoming: today (local) up to five years ahead.
  const [{ minExamDate, maxExamDate }] = useState(() => {
    const toLocalIso = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const today = new Date();
    const max = new Date(today);
    max.setFullYear(today.getFullYear() + 5);
    return { minExamDate: toLocalIso(today), maxExamDate: toLocalIso(max) };
  });

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const currentIeltsLevel = String(formData.get("currentIeltsLevel") || "");

    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetBand: formData.get("targetBand"),
          currentIeltsLevel: currentIeltsLevel || undefined,
          examDate: String(formData.get("examDate") || ""),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
          issues?: Record<string, string[] | undefined>;
        } | null;
        const firstIssue = payload?.issues
          ? Object.values(payload.issues).find((messages) => messages?.length)?.[0]
          : undefined;
        setError(firstIssue ?? payload?.error ?? "Unable to save your setup.");
        return;
      }

      await updateSession();
      // Without a known band, the diagnostic is the most useful first step.
      const fallback = currentIeltsLevel ? "/dashboard" : "/tests/diagnostic";
      router.push(getSafePostAuthPath(callbackUrl, null) ?? fallback);
    } catch {
      setError("Your setup could not be saved. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-5" onSubmit={onSubmit} aria-busy={loading}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-medium">
          Target band
          <select name="targetBand" className={selectClass} defaultValue="7.0" required>
            {bandOptions.map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          <span>
            Current band <span className="font-normal text-muted-foreground">(optional)</span>
          </span>
          <select name="currentIeltsLevel" className={selectClass} defaultValue="">
            <option value="">I don&apos;t know</option>
            {["4.0", "4.5", ...bandOptions].map((band) => (
              <option key={band} value={band}>
                {band}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="grid gap-2 text-sm font-medium">
        <span>
          Exam date <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <Input name="examDate" type="date" min={minExamDate} max={maxExamDate} />
      </label>

      {error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive-subtle p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <Button type="submit" disabled={loading} className="min-h-11">
        {loading ? "Saving..." : "Start practising"}
      </Button>
    </form>
  );
}
