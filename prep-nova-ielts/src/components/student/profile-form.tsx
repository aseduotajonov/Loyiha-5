"use client";

import type { Profile, User } from "@prisma/client";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type ProfileFormProps = {
  user: Pick<User, "name" | "email"> & {
    profile: Profile | null;
  };
  mode: "profile" | "study";
};

type FieldErrors = Record<string, string[]>;

const skillOptions = ["LISTENING", "READING", "WRITING", "SPEAKING"] as const;

export function ProfileForm({ user, mode }: ProfileFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [dirty]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    setError(null);
    setFieldErrors({});
    setLoading(true);

    const formData = new FormData(event.currentTarget);
    const baseline = getBaselinePayload(user);
    const body =
      mode === "profile"
        ? {
            ...baseline,
            name: formData.get("name"),
            email: formData.get("email"),
          }
        : {
            ...baseline,
            currentIeltsLevel: optionalValue(formData.get("currentIeltsLevel")),
            targetBand: optionalValue(formData.get("targetBand")),
            examDate: optionalValue(formData.get("examDate")),
            weakestSkill: optionalValue(formData.get("weakestSkill")),
            studyTimePerDay: optionalValue(formData.get("studyTimePerDay")),
            preferredLanguage: optionalValue(formData.get("preferredLanguage")),
            goal: optionalValue(formData.get("goal")),
          };

    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        issues?: FieldErrors;
      } | null;

      if (!response.ok) {
        setError(payload?.error ?? "Unable to update your settings.");
        setFieldErrors(
          payload?.issues ??
            (response.status === 409
              ? { email: [payload?.error ?? "That email is already in use."] }
              : {}),
        );
        return;
      }

      setMessage(
        mode === "profile" ? "Profile saved." : "Study preferences saved.",
      );
      setDirty(false);
      window.dispatchEvent(new Event("prepnova:learner-context-refresh"));
      router.refresh();
    } catch {
      setError(
        "Your settings could not be updated. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function cancelChanges() {
    formRef.current?.reset();
    setDirty(false);
    setMessage(null);
    setError(null);
    setFieldErrors({});
  }

  return (
    <form
      ref={formRef}
      className="grid gap-6"
      onSubmit={onSubmit}
      onChange={() => {
        setDirty(true);
        setMessage(null);
      }}
      aria-busy={loading}
    >
      {mode === "profile" ? (
        <div className="grid gap-5">
          <Field label="Full name" name="name" errors={fieldErrors}>
            <Input
              id="name"
              name="name"
              defaultValue={user.name ?? ""}
              required
              autoComplete="name"
              aria-invalid={Boolean(fieldErrors.name?.length)}
              aria-describedby={
                fieldErrors.name?.length ? "name-error" : undefined
              }
            />
          </Field>
          <Field label="Email" name="email" errors={fieldErrors}>
            <Input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email}
              required
              autoComplete="email"
              aria-invalid={Boolean(fieldErrors.email?.length)}
              aria-describedby={
                fieldErrors.email?.length ? "email-error" : undefined
              }
            />
          </Field>
          <p className="rounded-xl bg-muted px-4 py-3 text-xs leading-5 text-muted-foreground">
            Changing your email updates the address used to sign in. PrepNova
            does not currently provide a profile-photo upload flow.
          </p>
        </div>
      ) : (
        <div className="grid gap-7">
          <fieldset className="grid gap-4">
            <legend className="text-sm font-bold">Band goal</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field
                label="Current IELTS level"
                name="currentIeltsLevel"
                errors={fieldErrors}
              >
                <Input
                  id="currentIeltsLevel"
                  name="currentIeltsLevel"
                  type="number"
                  min="0"
                  max="9"
                  step="0.5"
                  defaultValue={user.profile?.currentIeltsLevel ?? ""}
                  aria-invalid={Boolean(fieldErrors.currentIeltsLevel?.length)}
                  aria-describedby={
                    fieldErrors.currentIeltsLevel?.length
                      ? "currentIeltsLevel-error"
                      : undefined
                  }
                />
              </Field>
              <Field label="Target band" name="targetBand" errors={fieldErrors}>
                <Input
                  id="targetBand"
                  name="targetBand"
                  type="number"
                  min="1"
                  max="9"
                  step="0.5"
                  defaultValue={user.profile?.targetBand ?? ""}
                  aria-invalid={Boolean(fieldErrors.targetBand?.length)}
                  aria-describedby={
                    fieldErrors.targetBand?.length
                      ? "targetBand-error"
                      : undefined
                  }
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 border-t border-border/70 pt-6">
            <legend className="text-sm font-bold">Schedule and focus</legend>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field label="Exam date" name="examDate" errors={fieldErrors}>
                <Input
                  id="examDate"
                  name="examDate"
                  type="date"
                  defaultValue={
                    user.profile?.examDate?.toISOString().slice(0, 10) ?? ""
                  }
                  aria-invalid={Boolean(fieldErrors.examDate?.length)}
                  aria-describedby={
                    fieldErrors.examDate?.length ? "examDate-error" : undefined
                  }
                />
              </Field>
              <Field
                label="Skill needing most attention"
                name="weakestSkill"
                errors={fieldErrors}
              >
                <select
                  id="weakestSkill"
                  name="weakestSkill"
                  defaultValue={user.profile?.weakestSkill ?? ""}
                  className="min-h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-invalid={Boolean(fieldErrors.weakestSkill?.length)}
                  aria-describedby={
                    fieldErrors.weakestSkill?.length
                      ? "weakestSkill-error"
                      : undefined
                  }
                >
                  <option value="">Not set</option>
                  {skillOptions.map((skill) => (
                    <option key={skill} value={skill}>
                      {toTitle(skill)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Daily study time (minutes)"
                name="studyTimePerDay"
                errors={fieldErrors}
              >
                <Input
                  id="studyTimePerDay"
                  name="studyTimePerDay"
                  type="number"
                  min="15"
                  max="600"
                  defaultValue={user.profile?.studyTimePerDay ?? ""}
                  aria-invalid={Boolean(fieldErrors.studyTimePerDay?.length)}
                  aria-describedby={
                    fieldErrors.studyTimePerDay?.length
                      ? "studyTimePerDay-error"
                      : undefined
                  }
                />
              </Field>
              <Field
                label="Preferred learning language"
                name="preferredLanguage"
                errors={fieldErrors}
              >
                <Input
                  id="preferredLanguage"
                  name="preferredLanguage"
                  defaultValue={user.profile?.preferredLanguage ?? ""}
                  aria-invalid={Boolean(fieldErrors.preferredLanguage?.length)}
                  aria-describedby={
                    fieldErrors.preferredLanguage?.length
                      ? "preferredLanguage-error"
                      : undefined
                  }
                />
              </Field>
            </div>
          </fieldset>

          <fieldset className="grid gap-4 border-t border-border/70 pt-6">
            <legend className="text-sm font-bold">Study goal</legend>
            <Field
              label="What are you preparing for?"
              name="goal"
              errors={fieldErrors}
            >
              <textarea
                id="goal"
                name="goal"
                className="min-h-28 rounded-md border border-input bg-background px-3 py-2 text-sm"
                defaultValue={user.profile?.goal ?? ""}
                maxLength={500}
                aria-invalid={Boolean(fieldErrors.goal?.length)}
                aria-describedby={
                  fieldErrors.goal?.length ? "goal-error" : undefined
                }
              />
            </Field>
          </fieldset>
        </div>
      )}

      <div className="border-t border-border/70 pt-5">
        <div aria-live="polite">
          {error ? (
            <p className="mb-4 text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          {message ? (
            <p className="mb-4 text-sm text-success" role="status">
              {message}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={!dirty || loading}
            onClick={cancelChanges}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !dirty} className="px-6">
            {loading ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </div>
    </form>
  );
}

function Field({
  label,
  name,
  errors,
  children,
}: {
  label: string;
  name: string;
  errors: FieldErrors;
  children: React.ReactNode;
}) {
  const message = errors[name]?.[0];
  return (
    <label htmlFor={name} className="grid gap-1.5 text-xs font-bold">
      {label}
      {children}
      {message ? (
        <span id={`${name}-error`} className="font-medium text-destructive">
          {message}
        </span>
      ) : null}
    </label>
  );
}

function getBaselinePayload(user: ProfileFormProps["user"]) {
  return {
    name: user.name ?? "",
    email: user.email,
    currentIeltsLevel: user.profile?.currentIeltsLevel ?? null,
    targetBand: user.profile?.targetBand ?? null,
    examDate: user.profile?.examDate?.toISOString().slice(0, 10) ?? null,
    weakestSkill: user.profile?.weakestSkill ?? null,
    studyTimePerDay: user.profile?.studyTimePerDay ?? null,
    preferredLanguage: user.profile?.preferredLanguage ?? null,
    goal: user.profile?.goal ?? null,
  };
}

function optionalValue(value: FormDataEntryValue | null) {
  const stringValue = String(value ?? "").trim();
  return stringValue ? stringValue : null;
}

function toTitle(value: string) {
  return value.toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}
