"use client";

import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

const skillOptions = [
  { value: "", label: "Not sure yet" },
  { value: "LISTENING", label: "Listening" },
  { value: "READING", label: "Reading" },
  { value: "WRITING", label: "Writing" },
  { value: "SPEAKING", label: "Speaking" },
] as const;

type OnboardingFormProps = {
  callbackUrl?: string;
};

export function OnboardingForm({ callbackUrl }: OnboardingFormProps) {
  const router = useRouter();
  const { update: updateSession } = useSession();
  const [step, setStep] = useState(1);
  const [startingPoint, setStartingPoint] = useState("diagnostic");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function moveToStep(nextStep: number, form: HTMLFormElement, validate = true) {
    setError(null);
    if (validate) {
      const fields = Array.from(
        form.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[data-step="${step}"]`),
      );
      const invalid = fields.find((field) => !field.checkValidity());
      if (invalid) {
        invalid.reportValidity();
        return;
      }
    }
    setStep(nextStep);
    requestAnimationFrame(() => {
      form
        .querySelector<HTMLElement>(`[data-step-panel="${nextStep}"] [data-step-heading]`)
        ?.focus();
    });
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < 3) {
      moveToStep(step + 1, event.currentTarget);
      return;
    }

    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentIeltsLevel:
            startingPoint === "existing" ? formData.get("currentIeltsLevel") : undefined,
          targetBand: formData.get("targetBand"),
          examDate: String(formData.get("examDate") || ""),
          weakestSkill: formData.get("weakestSkill") || undefined,
          studyTimePerDay: formData.get("studyTimePerDay"),
        }),
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(payload?.error ?? "Unable to save your setup.");
        return;
      }

      await updateSession();
      const fallback = startingPoint === "existing" ? "/dashboard" : "/tests/diagnostic";
      const safeCallback = getSafePostAuthPath(callbackUrl, null);
      router.push(safeCallback ?? fallback);
    } catch {
      setError("Your setup could not be saved. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-6" onSubmit={onSubmit} noValidate={false} aria-busy={loading}>
      <div
        role="progressbar"
        aria-label="Onboarding progress"
        aria-valuemin={1}
        aria-valuemax={3}
        aria-valuenow={step}
        aria-valuetext={`Step ${step} of 3: ${
          step === 1 ? "Goal" : step === 2 ? "Study constraints" : "Starting point"
        }`}
      >
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="font-semibold text-primary">Step {step} of 3</span>
          <span className="text-muted-foreground">
            {step === 1 ? "Goal" : step === 2 ? "Study constraints" : "Starting point"}
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div
            className="h-full rounded-full bg-primary transition-[width]"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>
      </div>

      <section
        data-step-panel="1"
        className={step === 1 ? "grid gap-5" : "hidden"}
        aria-labelledby="onboarding-goal-title"
        aria-hidden={step !== 1}
      >
        <div>
          <h2
            id="onboarding-goal-title"
            data-step-heading
            tabIndex={-1}
            className="text-xl font-semibold focus:outline-none"
          >
            What are you working toward?
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            Your target helps order recommendations. You can change it later.
          </p>
        </div>
        <label className="grid gap-2 text-sm font-medium">
          Target band
          <Input
            data-step="1"
            name="targetBand"
            type="number"
            step="0.5"
            min="1"
            max="9"
            required
          />
          <span className="text-xs font-normal text-muted-foreground">
            Choose 1.0–9.0 in half-band steps.
          </span>
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Exam date <span className="font-normal text-muted-foreground">(optional)</span>
          <Input data-step="1" name="examDate" type="date" />
          <span className="text-xs font-normal text-muted-foreground">
            Leave blank if you have no date yet.
          </span>
        </label>
      </section>

      <section
        data-step-panel="2"
        className={step === 2 ? "grid gap-5" : "hidden"}
        aria-labelledby="onboarding-time-title"
        aria-hidden={step !== 2}
      >
        <div>
          <h2
            id="onboarding-time-title"
            data-step-heading
            tabIndex={-1}
            className="text-xl font-semibold focus:outline-none"
          >
            What fits your schedule?
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            PrepNova uses this to avoid recommending tasks longer than your normal study block.
          </p>
        </div>
        <label className="grid gap-2 text-sm font-medium">
          Available minutes per study day
          <Input
            data-step="2"
            name="studyTimePerDay"
            type="number"
            min="15"
            max="600"
            defaultValue="30"
            required
          />
        </label>
        <label className="grid gap-2 text-sm font-medium">
          Skill focus
          <select
            data-step="2"
            name="weakestSkill"
            className="min-h-11 rounded-md border border-input bg-white px-3 text-base text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            defaultValue=""
          >
            {skillOptions.map((skill) => (
              <option key={skill.value} value={skill.value}>
                {skill.label}
              </option>
            ))}
          </select>
          <span className="text-xs font-normal text-muted-foreground">
            “Not sure yet” will use your diagnostic evidence instead.
          </span>
        </label>
      </section>

      <section
        data-step-panel="3"
        className={step === 3 ? "grid gap-4" : "hidden"}
        aria-labelledby="onboarding-start-title"
        aria-hidden={step !== 3}
      >
        <div>
          <h2
            id="onboarding-start-title"
            data-step-heading
            tabIndex={-1}
            className="text-xl font-semibold focus:outline-none"
          >
            Choose a starting point
          </h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            You do not need to know your current band to finish setup.
          </p>
        </div>
        <fieldset className="grid gap-3">
          <legend className="sr-only">Starting point</legend>
          {[
            ["diagnostic", "Take a diagnostic", "Recommended when you want a fresh baseline."],
            ["unknown", "I do not know my current level", "Start with the diagnostic after setup."],
            [
              "existing",
              "Use an existing score",
              "Enter a recent IELTS band as a starting estimate.",
            ],
          ].map(([value, label, detail]) => (
            <label
              key={value}
              className={`flex min-h-14 cursor-pointer gap-3 rounded-lg border p-4 transition-colors ${
                startingPoint === value
                  ? "border-primary bg-primary-subtle"
                  : "border-border bg-white hover:bg-muted"
              }`}
            >
              <input
                data-step="3"
                type="radio"
                name="startingPoint"
                value={value}
                checked={startingPoint === value}
                onChange={() => setStartingPoint(value)}
                className="mt-1 h-5 w-5 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-semibold text-foreground">{label}</span>
                <span className="mt-1 block text-sm leading-6 text-muted-foreground">{detail}</span>
              </span>
            </label>
          ))}
        </fieldset>
        {startingPoint === "existing" ? (
          <label className="grid gap-2 text-sm font-medium">
            Existing overall band
            <Input
              data-step="3"
              name="currentIeltsLevel"
              type="number"
              step="0.5"
              min="0"
              max="9"
              required
            />
            <span className="text-xs font-normal text-muted-foreground">
              Use a recent official result when possible. PrepNova displays it as profile context.
            </span>
          </label>
        ) : null}
      </section>

      {error ? (
        <div
          className="rounded-md border border-destructive/30 bg-destructive-subtle p-3 text-sm text-destructive"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
        {step > 1 ? (
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={(event) => {
              const form = event.currentTarget.form;
              if (form) moveToStep(Math.max(step - 1, 1), form, false);
            }}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" disabled={loading} className="min-h-11">
          {loading ? "Saving setup..." : step === 3 ? "Finish setup" : "Continue"}
          {!loading && step < 3 ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
        </Button>
      </div>
    </form>
  );
}
