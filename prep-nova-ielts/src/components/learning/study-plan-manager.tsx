"use client";

import { SPEAKING_ENABLED } from "@/constants/speaking";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";

type TaskStatus = "PENDING" | "IN_PROGRESS" | "DONE" | "SKIPPED";

type LearningPlan = {
  id: string;
  title: string;
  currentBand: number | null;
  targetBand: number | null;
  dailyStudyMinutes: number | null;
  weakSkills: string[];
  mockTestSchedule: string | null;
  vocabularyPlan: string | null;
  writingPlan: string | null;
  speakingPlan: string | null;
  startDate: string;
  endDate: string | null;
  weeklyGoals: Array<{
    id: string;
    weekNumber: number;
    title: string;
    description: string | null;
    target: string | null;
    status: TaskStatus;
    dueDate: string | null;
  }>;
  dailyTasks: Array<{
    id: string;
    title: string;
    description: string | null;
    skill: string | null;
    taskType: string;
    weekNumber: number | null;
    actionUrl: string | null;
    dueDate: string | null;
    durationMinutes: number | null;
    status: TaskStatus;
  }>;
};

type PlanPreview = {
  currentBand: number;
  targetBand: number;
  dailyStudyMinutes: number;
  weakSkills: string[];
  mistakeCounts: Record<string, number>;
  examDate: string | null;
  attemptCount: number;
  writingEvaluationCount: number;
  speakingEvaluationCount: number;
};

const skillLabels: Record<string, string> = {
  LISTENING: "Listening",
  READING: "Reading",
  WRITING: "Writing",
  SPEAKING: "Speaking",
};

export function StudyPlanManager({
  initialPlan,
  preview,
  canGenerate,
  recentlyMastered,
}: {
  initialPlan: LearningPlan | null;
  preview: PlanPreview;
  canGenerate: boolean;
  recentlyMastered: Array<{ id: string; word: string; mastery: number }>;
}) {
  const router = useRouter();
  const [plan, setPlan] = useState(initialPlan);
  // router.refresh() after generating sends a new plan from the server; adopt it.
  const [syncedInitialPlan, setSyncedInitialPlan] = useState(initialPlan);
  if (initialPlan !== syncedInitialPlan) {
    setSyncedInitialPlan(initialPlan);
    setPlan(initialPlan);
  }
  const [view, setView] = useState<"TODAY" | "WEEK" | "ALL">("TODAY");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const visibleTasks = useMemo(() => {
    if (!plan) return [];
    const today = dateKey(new Date());
    if (view === "TODAY")
      return plan.dailyTasks.filter((task) => dateKey(task.dueDate) === today);
    if (view === "WEEK") {
      const end = new Date();
      end.setDate(end.getDate() + 6);
      return plan.dailyTasks.filter((task) => {
        if (!task.dueDate) return false;
        const due = new Date(task.dueDate);
        return due >= startOfToday() && due <= end;
      });
    }
    return plan.dailyTasks;
  }, [plan, view]);
  const groupedTasks = useMemo(() => groupTasks(visibleTasks), [visibleTasks]);
  const today = dateKey(new Date());
  const todayTasks =
    plan?.dailyTasks.filter((task) => dateKey(task.dueDate) === today) ?? [];
  const nextTask =
    todayTasks.find((task) => task.status === "IN_PROGRESS") ??
    todayTasks.find((task) => task.status === "PENDING") ??
    plan?.dailyTasks.find((task) => task.status === "IN_PROGRESS") ??
    plan?.dailyTasks.find((task) => task.status === "PENDING") ??
    null;
  const weekTasks = useMemo(() => {
    if (!plan) return [];
    const end = new Date();
    end.setHours(23, 59, 59, 999);
    end.setDate(end.getDate() + 6);
    return plan.dailyTasks.filter((task) => {
      if (!task.dueDate) return false;
      const due = new Date(task.dueDate);
      return due >= startOfToday() && due <= end;
    });
  }, [plan]);
  const activeGoal =
    plan?.weeklyGoals.find((goal) => goal.status === "IN_PROGRESS") ??
    plan?.weeklyGoals.find((goal) => goal.status === "PENDING") ??
    plan?.weeklyGoals.at(-1) ??
    null;

  function generatePlan() {
    startTransition(async () => {
      setMessage("Generating your plan from current learning data...");
      const response = await fetch("/api/study-plan/generate", {
        method: "POST",
      });
      const body = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        setMessage(body?.error ?? "Unable to generate the study plan.");
        return;
      }
      setMessage("Study plan generated.");
      router.refresh();
    });
  }

  function updateTask(taskId: string, status: TaskStatus) {
    if (!plan) return;
    const previous = plan;
    setPlan({
      ...plan,
      dailyTasks: plan.dailyTasks.map((task) =>
        task.id === taskId ? { ...task, status } : task,
      ),
    });
    startTransition(async () => {
      const response = await fetch(`/api/study-plan/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!response.ok) {
        setPlan(previous);
        setMessage("Unable to update the task.");
        return;
      }
      setMessage(
        status === "DONE" ? "Task completed." : "Task status updated.",
      );
      router.refresh();
    });
  }

  if (!plan) {
    return (
      <div className="grid gap-6">
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Signal label="Current band" value={preview.currentBand.toFixed(1)} />
          <Signal label="Target band" value={preview.targetBand.toFixed(1)} />
          <Signal
            label="Daily study"
            value={`${preview.dailyStudyMinutes} min`}
          />
          <Signal
            label="Primary focus"
            value={skillLabels[preview.weakSkills[0]] ?? "Balanced"}
          />
        </section>
        <Card className="relative overflow-hidden">
          <CardHeader>
            <CardTitle>Generate your personalized plan</CardTitle>
            <CardDescription>
              {preview.attemptCount} scored attempts,{" "}
              {preview.writingEvaluationCount} Writing evaluations,{" "}
              {preview.speakingEvaluationCount} Speaking evaluations, and open
              mistakes are available as planning signals.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <PrepNovaStateIllustration
              name="learning-path"
              className="h-40 w-40 justify-self-center sm:absolute sm:right-8 sm:top-8"
            />
            <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
              {preview.weakSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-md border border-border px-3 py-2"
                >
                  {skillLabels[skill]} focus
                </span>
              ))}
            </div>
            {canGenerate ? (
              <Button
                type="button"
                className="w-fit"
                disabled={isPending}
                onClick={generatePlan}
              >
                {isPending ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <PrepNovaIcon name="target" className="h-4 w-4" />
                )}
                Generate study plan
              </Button>
            ) : (
              <Button asChild className="w-fit">
                <Link href="/pricing?required=aiStudyPlan">
                  Upgrade for study plans
                </Link>
              </Button>
            )}
            {message ? <StatusMessage message={message} /> : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  const planEnded = plan.endDate
    ? new Date(plan.endDate) < startOfToday()
    : false;
  const showSpeakingPlan = SPEAKING_ENABLED && Boolean(plan.speakingPlan);
  const weekDone = weekTasks.filter((task) => task.status === "DONE").length;

  return (
    <div className="grid gap-6">
      {planEnded ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/25 bg-warning-subtle px-5 py-4"
        >
          <p className="text-sm text-foreground">
            <strong>This plan ended on {formatDate(plan.endDate)}.</strong>{" "}
            {canGenerate
              ? "Refresh it to get new tasks based on your latest results."
              : "Upgrade to Premium to build a fresh plan from your latest results."}
          </p>
          {canGenerate ? (
            <Button
              type="button"
              size="sm"
              disabled={isPending}
              onClick={generatePlan}
            >
              <PrepNovaIcon name="refresh" className="h-4 w-4" />
              Refresh plan
            </Button>
          ) : (
            <Button asChild size="sm">
              <Link href="/pricing?required=aiStudyPlan">See Premium</Link>
            </Button>
          )}
        </div>
      ) : null}
      <section className="grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(19rem,0.8fr)]">
        <article className="pn-learner-hero rounded-[28px] p-6 sm:p-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="target" className="h-3.5 w-3.5" />
              Today&apos;s focus
            </div>
            {nextTask ? (
              <>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {nextTask.title}
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/70">
                  {nextTask.description ??
                    `Your plan recommends this ${formatTaskType(nextTask.taskType)} activity next.`}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs font-semibold text-white/80">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
                    {nextTask.durationMinutes ?? plan.dailyStudyMinutes ?? 0}{" "}
                    min
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <PrepNovaIcon name="calendar" className="h-3.5 w-3.5" />
                    {dateKey(nextTask.dueDate) === today
                      ? "Planned for today"
                      : nextTask.dueDate &&
                          new Date(nextTask.dueDate) < startOfToday()
                        ? `Missed · ${formatDate(nextTask.dueDate)}`
                        : formatDate(nextTask.dueDate)}
                  </span>
                  <span className="inline-flex items-center rounded-full bg-white/10 px-3 py-1.5 capitalize">
                    {formatTaskType(nextTask.taskType)}
                  </span>
                </div>
                {nextTask.actionUrl ? (
                  <Link
                    href={nextTask.actionUrl}
                    className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
                  >
                    Start focused session
                    <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                  </Link>
                ) : null}
              </>
            ) : (
              <>
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  You&apos;re caught up
                </h2>
                <p className="mt-2 text-sm leading-6 text-white/70">
                  There are no unfinished activities in this plan. Review
                  completed work or refresh the plan when you are ready.
                </p>
              </>
            )}
          </div>
        </article>

        <aside className="glass-panel rounded-3xl border p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                Your week
              </p>
              <h2 className="mt-2 text-lg font-bold text-foreground">
                {activeGoal?.title ?? plan.title}
              </h2>
            </div>
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="calendar" className="h-5 w-5" />
            </span>
          </div>
          {activeGoal?.description ? (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              {activeGoal.description}
            </p>
          ) : null}
          {weekTasks.length ? (
            <div className="mt-5 h-2 overflow-hidden rounded-full bg-muted">
              <span
                className="block h-full rounded-full bg-gradient-to-r from-primary to-[#8b5cf6]"
                style={{
                  width: `${Math.round((weekDone / weekTasks.length) * 100)}%`,
                }}
              />
            </div>
          ) : null}
          <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>
              {weekTasks.length
                ? `${weekDone} of ${weekTasks.length} tasks this week`
                : "No tasks scheduled this week"}
            </span>
            <span>{plan.dailyStudyMinutes ?? 0} min/day</span>
          </div>
          <div className="mt-5">
            {canGenerate ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={isPending}
                onClick={generatePlan}
              >
                <PrepNovaIcon name="refresh" className="h-4 w-4" />
                Refresh plan
              </Button>
            ) : (
              <Button asChild size="sm" variant="outline">
                <Link href="/pricing?required=aiStudyPlan">
                  Get a new plan with Premium
                </Link>
              </Button>
            )}
          </div>
        </aside>
      </section>

      <section>
        <article className="glass-panel relative overflow-hidden rounded-3xl border p-5 sm:p-6">
          <div className="relative z-10 flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                {formatBand(plan.currentBand)} to {formatBand(plan.targetBand)}
              </p>
              <h2 className="mt-1 text-base font-bold text-foreground">
                Your learning path
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Weekly checkpoints from {formatDate(plan.startDate)} to{" "}
                {formatDate(plan.endDate)}.
              </p>
            </div>
          </div>
          {plan.weeklyGoals.length ? (
            <ol className="relative z-10 mt-5 flex snap-x gap-3 overflow-x-auto pb-2 lg:pr-28">
              {plan.weeklyGoals.map((goal, index) => (
                // Fixed width on small screens so the weeks scroll sideways
                // instead of squeezing into letter-wide columns.
                <li
                  key={goal.id}
                  className="w-40 shrink-0 snap-start lg:w-auto lg:min-w-0 lg:flex-1 lg:shrink"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${
                        goal.status === "DONE"
                          ? "bg-success text-white"
                          : goal.status === "IN_PROGRESS"
                            ? "bg-primary text-white"
                            : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {goal.status === "DONE" ? (
                        <PrepNovaIcon name="check" className="h-4 w-4" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    {index < plan.weeklyGoals.length - 1 ? (
                      <span className="h-px flex-1 bg-border" />
                    ) : null}
                  </div>
                  <p className="mt-3 text-sm font-bold text-foreground">
                    {goal.title}
                  </p>
                  <p className="mt-1 text-xs capitalize text-muted-foreground">
                    {formatStatus(goal.status)}
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">
              No weekly checkpoints are scheduled.
            </p>
          )}
        </article>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="glass-panel rounded-3xl border p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-warning-subtle text-warning">
              <PrepNovaIcon name="target" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold">Needs attention</h2>
              <p className="text-xs text-muted-foreground">
                Signals used to build this plan.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {plan.weakSkills.length ? (
              plan.weakSkills.map((skill) => (
                <span
                  key={skill}
                  className="rounded-full bg-primary-subtle px-3 py-2 text-xs font-bold text-primary"
                >
                  {skillLabels[skill] ?? skill}
                </span>
              ))
            ) : (
              <span className="text-sm text-muted-foreground">
                {SPEAKING_ENABLED
                  ? "Balanced practice across all four skills."
                  : "Balanced practice across Listening, Reading, and Writing."}
              </span>
            )}
          </div>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            {activeGoal?.target ??
              "Keep a balanced practice rhythm and complete each planned checkpoint."}
          </p>
        </article>

        <article className="glass-panel rounded-3xl border p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-success-subtle text-success">
              <PrepNovaIcon name="vocabulary" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold">Recently mastered</h2>
              <p className="text-xs text-muted-foreground">
                Vocabulary at 80% mastery or higher.
              </p>
            </div>
          </div>
          {recentlyMastered.length ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {recentlyMastered.map((item) => (
                <span
                  key={item.id}
                  className="rounded-full border border-success/20 bg-success-subtle px-3 py-2 text-xs font-bold text-success"
                >
                  {item.word} · {item.mastery}%
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted-foreground">
              No words have reached 80% mastery yet. Completed vocabulary
              reviews will appear here.
            </p>
          )}
        </article>
      </section>

      <details className="glass-panel rounded-3xl border p-5 sm:p-6">
        <summary className="flex min-h-11 cursor-pointer list-none items-center font-bold text-foreground">
          Plan structure and schedule
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {showSpeakingPlan
              ? "Mock, vocabulary, Writing, and Speaking"
              : "Mock, vocabulary, and Writing"}
          </span>
        </summary>
        <div
          className={`mt-5 grid gap-4 text-sm leading-6 text-muted-foreground sm:grid-cols-2 ${
            showSpeakingPlan ? "lg:grid-cols-4" : "lg:grid-cols-3"
          }`}
        >
          <PlanLine label="Mock tests" value={plan.mockTestSchedule} />
          <PlanLine label="Vocabulary" value={plan.vocabularyPlan} />
          <PlanLine label="Writing" value={plan.writingPlan} />
          {showSpeakingPlan ? (
            <PlanLine label="Speaking" value={plan.speakingPlan} />
          ) : null}
        </div>
      </details>

      <section className="grid gap-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-semibold text-foreground">
              Daily tasks
            </h2>
            <p className="text-sm text-muted-foreground">
              {plan.dailyTasks.filter((task) => task.status === "DONE").length}{" "}
              of {plan.dailyTasks.length} completed
            </p>
          </div>
          <div className="flex gap-2" aria-label="Task date range">
            {(["TODAY", "WEEK", "ALL"] as const).map((option) => (
              <Button
                key={option}
                type="button"
                size="sm"
                variant={view === option ? "default" : "outline"}
                onClick={() => setView(option)}
              >
                {option === "TODAY"
                  ? "Today"
                  : option === "WEEK"
                    ? "7 days"
                    : "All"}
              </Button>
            ))}
          </div>
        </div>

        {groupedTasks.map(([date, tasks]) => (
          <div key={date} className="grid gap-2">
            <p className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
              <PrepNovaIcon name="calendar" className="h-4 w-4 text-primary" />
              {formatDate(date)}
            </p>
            <div className="glass-panel divide-y divide-border/55 overflow-hidden rounded-2xl border">
              {tasks.map((task) => (
                <div
                  key={task.id}
                  className="grid gap-3 bg-white/20 p-4 lg:grid-cols-[auto_1fr_auto] lg:items-center"
                >
                  <Button
                    type="button"
                    size="icon"
                    variant={task.status === "DONE" ? "default" : "outline"}
                    disabled={isPending}
                    onClick={() =>
                      updateTask(
                        task.id,
                        task.status === "DONE" ? "PENDING" : "DONE",
                      )
                    }
                    title={
                      task.status === "DONE" ? "Mark pending" : "Mark complete"
                    }
                  >
                    {task.status === "DONE" ? (
                      <PrepNovaIcon name="check" className="h-4 w-4" />
                    ) : (
                      <span
                        className="h-3.5 w-3.5 rounded-full border-2 border-current"
                        aria-hidden="true"
                      />
                    )}
                  </Button>
                  <div>
                    <p
                      className={
                        task.status === "DONE"
                          ? "font-medium text-muted-foreground line-through"
                          : "font-medium text-foreground"
                      }
                    >
                      {task.title}
                    </p>
                    {task.description ? (
                      <p className="mt-1 text-sm leading-6 text-muted-foreground">
                        {task.description}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatTaskType(task.taskType)} -{" "}
                      {task.durationMinutes ?? 0} min
                    </p>
                  </div>
                  {task.actionUrl ? (
                    <Button asChild size="sm" variant="outline">
                      <Link href={task.actionUrl}>
                        Open
                        <PrepNovaIcon
                          name="external-link"
                          className="h-4 w-4"
                        />
                      </Link>
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        ))}

        {!groupedTasks.length ? (
          <div className="state-panel rounded-2xl p-6 text-sm text-muted-foreground">
            No tasks are scheduled in this date range.
          </div>
        ) : null}
      </section>

      {message ? <StatusMessage message={message} /> : null}
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-border/55 p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 lg:[&:nth-child(odd)]:border-r">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function PlanLine({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="font-medium text-foreground">{label}</p>
      <p>{value ?? "Not scheduled"}</p>
    </div>
  );
}

function StatusMessage({ message }: { message: string }) {
  return (
    <p
      className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm text-muted-foreground"
      role="status"
      aria-live="polite"
    >
      {message}
    </p>
  );
}

function groupTasks(tasks: LearningPlan["dailyTasks"]) {
  const groups = new Map<string, LearningPlan["dailyTasks"]>();
  for (const task of tasks) {
    const key = task.dueDate ? dateKey(task.dueDate) : "Unscheduled";
    groups.set(key, [...(groups.get(key) ?? []), task]);
  }
  return [...groups.entries()];
}

function dateKey(value: string | Date | null) {
  if (!value) return "";
  return new Date(value).toISOString().slice(0, 10);
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function formatDate(value: string | null) {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function formatBand(value: number | null) {
  return value == null ? "Not set" : value.toFixed(1);
}

function formatStatus(value: TaskStatus) {
  return value.toLowerCase().replace("_", " ");
}

function formatTaskType(value: string) {
  return value.toLowerCase().replaceAll("_", " ");
}
