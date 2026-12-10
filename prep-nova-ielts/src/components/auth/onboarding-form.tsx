"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { getSafePostAuthPath } from "@/lib/safe-redirect";
import { cn } from "@/lib/utils";

const bandOptions = ["5.0", "5.5", "6.0", "6.5", "7.0", "7.5", "8.0", "8.5", "9.0"];
const minuteOptions = [15, 30, 60, 90];
const skillOptions = [
  { value: "", label: "Not sure" },
  { value: "LISTENING", label: "Listening" },
  { value: "READING", label: "Reading" },
  { value: "WRITING", label: "Writing" },
  ...(SPEAKING_ENABLED ? [{ value: "SPEAKING", label: "Speaking" }] : []),
];

const selectClass =
  "min-h-11 w-full rounded-md border border-input bg-background px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

type OnboardingFormProps = {
  callbackUrl?: string;
};

export function OnboardingForm({ callbackUrl }: OnboardingFormProps) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [minutes, setMinutes] = useState(30);
  const [skill, setSkill] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
          weakestSkill: skill || undefined,
          studyTimePerDay: minutes,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Unable to save your setup.");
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
        <Input name="examDate" type="date" />
      </label>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Study time per day</legend>
        <div className="grid grid-cols-4 gap-2">
          {minuteOptions.map((value) => (
            <ChoiceChip
              key={value}
              selected={minutes === value}
              onClick={() => setMinutes(value)}
            >
              {value} min
            </ChoiceChip>
          ))}
        </div>
      </fieldset>

      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-medium">Skill to focus on</legend>
        <div className="flex flex-wrap gap-2">
          {skillOptions.map((option) => (
            <ChoiceChip
              key={option.value}
              selected={skill === option.value}
              onClick={() => setSkill(option.value)}
            >
              {option.label}
            </ChoiceChip>
          ))}
        </div>
      </fieldset>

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

function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-lg border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        selected
          ? "border-primary bg-primary-subtle text-primary"
          : "border-border bg-background text-foreground hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}
