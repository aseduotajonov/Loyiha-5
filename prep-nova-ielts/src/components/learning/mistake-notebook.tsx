"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { AlertCircle, CheckCircle2, ExternalLink, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

type MistakeStatus = "OPEN" | "REVIEWING" | "RESOLVED";

type Mistake = {
  id: string;
  skill: string | null;
  source: string;
  category: string | null;
  questionType: string | null;
  questionText: string | null;
  note: string;
  userAnswer: string | null;
  correctAnswer: string | null;
  explanation: string | null;
  correction: string | null;
  retryUrl: string | null;
  status: MistakeStatus;
  createdAt: string;
};

const skillLabels: Record<string, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

export function MistakeNotebook({ initialMistakes }: { initialMistakes: Mistake[] }) {
  const [mistakes, setMistakes] = useState(initialMistakes);
  const [skillFilter, setSkillFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const filtered = useMemo(
    () =>
      mistakes.filter((mistake) => {
        const skillMatches = skillFilter === "ALL" || mistake.skill === skillFilter;
        const statusMatches =
          statusFilter === "ALL" ||
          (statusFilter === "ACTIVE"
            ? mistake.status !== "RESOLVED"
            : mistake.status === statusFilter);
        return skillMatches && statusMatches;
      }),
    [mistakes, skillFilter, statusFilter],
  );
  const nextMistake =
    mistakes.find((mistake) => mistake.status === "REVIEWING") ??
    mistakes.find((mistake) => mistake.status === "OPEN") ??
    null;

  function updateStatus(mistakeId: string, status: MistakeStatus) {
    const previous = mistakes;
    setMistakes((current) =>
      current.map((mistake) => (mistake.id === mistakeId ? { ...mistake, status } : mistake)),
    );
    startTransition(async () => {
      const response = await fetch(`/api/mistakes/${mistakeId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        setMistakes(previous);
        setMessage("Unable to update this mistake.");
        return;
      }
      setMessage(status === "RESOLVED" ? "Mistake marked resolved." : "Mistake status updated.");
    });
  }

  return (
    <div className="grid gap-6">
      {nextMistake ? (
        <section className="action-spotlight glass-panel grid gap-4 rounded-[22px] border p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-6">
          <div className="relative z-10 min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
              Next correction
            </p>
            <h2 className="mt-1 line-clamp-2 text-lg font-bold text-foreground">
              {nextMistake.questionText ?? nextMistake.note}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {nextMistake.skill ? skillLabels[nextMistake.skill] : "General"} ·{" "}
              {formatLabel(nextMistake.status)}
            </p>
          </div>
          {nextMistake.retryUrl ? (
            <Button asChild className="relative z-10 min-h-11">
              <Link href={nextMistake.retryUrl}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retry now
              </Link>
            </Button>
          ) : null}
        </section>
      ) : null}

      <section className="glass-panel grid overflow-hidden rounded-[22px] border sm:grid-cols-3">
        <Metric label="Open" value={mistakes.filter((item) => item.status === "OPEN").length} />
        <Metric
          label="Reviewing"
          value={mistakes.filter((item) => item.status === "REVIEWING").length}
        />
        <Metric
          label="Resolved"
          value={mistakes.filter((item) => item.status === "RESOLVED").length}
        />
      </section>

      <div className="library-toolbar glass-panel grid gap-3 rounded-[20px] border p-3 sm:p-4">
        <div
          className="segmented-track flex gap-1 overflow-x-auto rounded-xl p-1"
          aria-label="Filter mistakes by skill"
        >
          {[
            ["ALL", "All skills"],
            ["LISTENING", "Listening"],
            ["READING", "Reading"],
            ["WRITING", "Writing"],
            ["SPEAKING", "Speaking"],
          ].map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={skillFilter === value}
              className="segmented-option shrink-0"
              onClick={() => setSkillFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
        <div
          className="segmented-track flex gap-1 overflow-x-auto rounded-xl p-1"
          aria-label="Filter mistakes by status"
        >
          {[
            ["ACTIVE", "Active"],
            ["OPEN", "Open"],
            ["REVIEWING", "Reviewing"],
            ["RESOLVED", "Resolved"],
            ["ALL", "All statuses"],
          ].map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={statusFilter === value}
              className="segmented-option shrink-0"
              onClick={() => setStatusFilter(value)}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <section className="grid gap-4">
        {filtered.map((mistake) => (
          <article
            key={mistake.id}
            className="glass-card grid gap-5 rounded-[20px] border p-5 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                  <span>{mistake.skill ? skillLabels[mistake.skill] : "General"}</span>
                  <span>{mistake.category ?? "Mistake"}</span>
                  <span>{mistake.questionType ?? formatLabel(mistake.source)}</span>
                </div>
                <h2 className="mt-2 font-semibold text-foreground">
                  {mistake.questionText ?? mistake.note}
                </h2>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {formatLabel(mistake.status)}
              </span>
            </div>

            {mistake.questionText ? (
              <p className="text-sm leading-6 text-muted-foreground">{mistake.note}</p>
            ) : null}

            <div className="grid gap-3 md:grid-cols-2">
              <AnswerPanel
                label="Your answer"
                value={mistake.userAnswer ?? "No answer was recorded."}
                tone="wrong"
              />
              <AnswerPanel
                label="Correct answer"
                value={mistake.correctAnswer ?? mistake.correction ?? "No correction saved."}
                tone="correct"
              />
            </div>

            {(mistake.explanation || mistake.correction) && (
              <div className="rounded-md bg-muted/40 p-4 text-sm leading-6 text-muted-foreground">
                <p className="font-medium text-foreground">Explanation</p>
                <p className="mt-1">{mistake.explanation ?? mistake.correction}</p>
                {mistake.explanation && mistake.correction ? (
                  <p className="mt-2 text-foreground">Next correction: {mistake.correction}</p>
                ) : null}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {mistake.retryUrl ? (
                <Button asChild size="sm">
                  <Link href={mistake.retryUrl}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    Retry
                  </Link>
                </Button>
              ) : null}
              {mistake.status === "OPEN" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => updateStatus(mistake.id, "REVIEWING")}
                >
                  Start review
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
              {mistake.status !== "RESOLVED" ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => updateStatus(mistake.id, "RESOLVED")}
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Mark resolved
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => updateStatus(mistake.id, "OPEN")}
                >
                  Reopen
                </Button>
              )}
            </div>
          </article>
        ))}

        {!filtered.length ? (
          <div className="state-panel rounded-2xl p-6 text-sm text-muted-foreground">
            No mistakes match these filters.
          </div>
        ) : null}
      </section>

      {message ? (
        <p
          className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
          role="status"
          aria-live="polite"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}

function AnswerPanel({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: "wrong" | "correct";
}) {
  return (
    <div
      className={`inset-surface rounded-xl border-l-2 p-4 ${tone === "wrong" ? "border-l-destructive" : "border-l-reading"}`}
    >
      <p className="flex items-center gap-2 text-sm font-medium text-foreground">
        {tone === "wrong" ? (
          <AlertCircle className="h-4 w-4 text-destructive" aria-hidden="true" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
        )}
        {label}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">{value}</p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="border-b border-border/55 p-5 last:border-b-0 sm:border-b-0 sm:border-r sm:last:border-r-0">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function formatLabel(value: string) {
  return value.toLowerCase().replaceAll("_", " ");
}
