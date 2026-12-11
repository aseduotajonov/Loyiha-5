"use client";

import { SPEAKING_ENABLED } from "@/constants/speaking";
import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  RotateCcw,
} from "lucide-react";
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

const PAGE_SIZE = 10;

export function MistakeNotebook({
  initialMistakes,
}: {
  initialMistakes: Mistake[];
}) {
  const [mistakes, setMistakes] = useState(initialMistakes);
  const [skillFilter, setSkillFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ACTIVE");
  const [message, setMessage] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isPending, startTransition] = useTransition();
  const filtered = useMemo(
    () =>
      mistakes.filter((mistake) => {
        const skillMatches =
          skillFilter === "ALL" || mistake.skill === skillFilter;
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
      current.map((mistake) =>
        mistake.id === mistakeId ? { ...mistake, status } : mistake,
      ),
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
      setMessage(
        status === "RESOLVED"
          ? "Mistake marked resolved."
          : "Mistake status updated.",
      );
    });
  }

  return (
    <div className="grid gap-6">
      <section className="pn-learner-hero pn-tone-rose rounded-[28px] p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {nextMistake ? "Next correction" : "Mistake notebook"}
            </p>
            <h2 className="mt-4 line-clamp-2 text-2xl font-bold leading-snug tracking-tight text-white sm:text-3xl">
              {nextMistake
                ? (nextMistake.questionText ?? nextMistake.note)
                : "Nothing left to correct"}
            </h2>
            <p className="mt-2 text-sm text-white/65">
              {nextMistake
                ? `${nextMistake.skill ? skillLabels[nextMistake.skill] : "General"} · ${formatLabel(nextMistake.status)}`
                : "Wrong answers from your tests are saved here automatically."}
            </p>
            {nextMistake?.retryUrl ? (
              <Link
                href={nextMistake.retryUrl}
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retry now
              </Link>
            ) : null}
          </div>
          <dl className="grid grid-cols-3 gap-3 lg:w-[22rem]">
            <Metric
              label="Open"
              value={mistakes.filter((item) => item.status === "OPEN").length}
            />
            <Metric
              label="Reviewing"
              value={
                mistakes.filter((item) => item.status === "REVIEWING").length
              }
            />
            <Metric
              label="Resolved"
              value={
                mistakes.filter((item) => item.status === "RESOLVED").length
              }
            />
          </dl>
        </div>
      </section>

      <div className="grid gap-3">
        <div
          className="flex gap-2 overflow-x-auto pb-1"
          aria-label="Filter mistakes by skill"
        >
          {[
            ["ALL", "All skills"],
            ["LISTENING", "Listening"],
            ["READING", "Reading"],
            ["WRITING", "Writing"],
            ...(SPEAKING_ENABLED ? [["SPEAKING", "Speaking"]] : []),
          ].map(([value, label]) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant="ghost"
              aria-pressed={skillFilter === value}
              className={pill(skillFilter === value)}
              onClick={() => {
                setSkillFilter(value);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
        <div
          className="flex gap-2 overflow-x-auto pb-1"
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
              className={pill(statusFilter === value)}
              onClick={() => {
                setStatusFilter(value);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      <section className="grid gap-4">
        {filtered.slice(0, visibleCount).map((mistake) => (
          <article
            key={mistake.id}
            className="glass-card grid gap-5 rounded-3xl border p-5 sm:p-6"
          >
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                  <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-primary">
                    {mistake.skill ? skillLabels[mistake.skill] : "General"}
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {mistake.category ?? "Mistake"}
                  </span>
                  <span className="rounded-full bg-muted px-2.5 py-1">
                    {mistake.questionType ?? formatLabel(mistake.source)}
                  </span>
                </div>
                <h2 className="mt-3 text-base font-bold leading-snug text-foreground">
                  {mistake.questionText ?? mistake.note}
                </h2>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold capitalize ${
                  mistake.status === "RESOLVED"
                    ? "bg-success-subtle text-success"
                    : mistake.status === "REVIEWING"
                      ? "bg-warning-subtle text-warning"
                      : "bg-destructive-subtle text-destructive"
                }`}
              >
                {formatLabel(mistake.status)}
              </span>
            </div>

            {mistake.questionText ? (
              <p className="text-sm leading-6 text-muted-foreground">
                {mistake.note}
              </p>
            ) : null}

            <div className="grid gap-3 md:grid-cols-2">
              <AnswerPanel
                label="Your answer"
                value={mistake.userAnswer ?? "No answer was recorded."}
                tone="wrong"
              />
              <AnswerPanel
                label="Correct answer"
                value={
                  mistake.correctAnswer ??
                  mistake.correction ??
                  "No correction saved."
                }
                tone="correct"
              />
            </div>

            {(mistake.explanation || mistake.correction) && (
              <div className="rounded-2xl border border-primary/15 bg-primary-subtle/40 p-4 text-sm leading-6 text-muted-foreground">
                <p className="font-bold text-foreground">Explanation</p>
                <p className="mt-1">
                  {mistake.explanation ?? mistake.correction}
                </p>
                {mistake.explanation && mistake.correction ? (
                  <p className="mt-2 text-foreground">
                    Next correction: {mistake.correction}
                  </p>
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

        {filtered.length > visibleCount ? (
          <div className="flex flex-col items-center gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-full px-6"
              onClick={() => setVisibleCount((count) => count + PAGE_SIZE)}
            >
              Show more
            </Button>
            <p className="text-xs text-muted-foreground">
              Showing {visibleCount} of {filtered.length}
            </p>
          </div>
        ) : null}

        {!filtered.length ? (
          <div className="rounded-3xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No mistakes match these filters.
          </div>
        ) : null}
      </section>

      {message ? (
        <p
          className="rounded-xl border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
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
      className={`rounded-2xl border p-4 ${tone === "wrong" ? "border-destructive/20 bg-destructive-subtle/40" : "border-success/20 bg-success-subtle/40"}`}
    >
      <p className="flex items-center gap-2 text-sm font-bold text-foreground">
        {tone === "wrong" ? (
          <AlertCircle
            className="h-4 w-4 text-destructive"
            aria-hidden="true"
          />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
        )}
        {label}
      </p>
      <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
        {value}
      </p>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] px-4 py-3">
      <dt className="text-xs font-medium text-white/60">{label}</dt>
      <dd className="text-2xl font-bold tracking-tight text-white">{value}</dd>
    </div>
  );
}

function pill(active: boolean) {
  return `min-h-10 shrink-0 rounded-full border px-4 text-xs font-semibold ${
    active
      ? "border-primary/20 bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
      : "border-border bg-card text-muted-foreground hover:text-foreground"
  }`;
}

function formatLabel(value: string) {
  return value.toLowerCase().replaceAll("_", " ");
}
