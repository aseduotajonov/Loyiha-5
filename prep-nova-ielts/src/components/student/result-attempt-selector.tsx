"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

type ResultAttemptSelectorProps = {
  attempts: Array<{ id: string; label: string }>;
  selectedId: string | null;
};

export function ResultAttemptSelector({
  attempts,
  selectedId,
}: ResultAttemptSelectorProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [attemptId, setAttemptId] = useState(
    selectedId ?? attempts[0]?.id ?? "",
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!attemptId || attemptId === selectedId) return;

    startTransition(() => {
      router.push(`/progress?attempt=${encodeURIComponent(attemptId)}`);
    });
  }

  return (
    <form className="flex flex-wrap gap-2" onSubmit={handleSubmit}>
      <label
        className="grid gap-1 text-xs font-semibold text-muted-foreground"
        htmlFor="result-attempt"
      >
        Attempt
        <select
          id="result-attempt"
          name="attempt"
          value={attemptId}
          onChange={(event) => setAttemptId(event.target.value)}
          className="min-h-11 max-w-full rounded-lg border border-border bg-white px-3 text-sm font-semibold text-foreground sm:min-w-[22rem]"
        >
          {attempts.map((attempt) => (
            <option key={attempt.id} value={attempt.id}>
              {attempt.label}
            </option>
          ))}
        </select>
      </label>
      <button
        type="submit"
        disabled={isPending || !attemptId || attemptId === selectedId}
        className="mt-auto min-h-11 rounded-lg border border-primary/25 bg-primary-subtle px-4 text-xs font-bold text-primary disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isPending ? "Loading…" : "View result"}
      </button>
    </form>
  );
}
