import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand } from "@/lib/format";
import {
  FULL_MOCK_COOKIE,
  openFullMockPlan,
  getFullMockAvailability,
  getFullMockHistory,
  getFullMockProgress,
  type FullMockAvailability,
  type FullMockHistoryItem,
  type FullMockProgress,
  type FullMockStage,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";
import { getSubscriptionAccess } from "@/lib/subscription";

export const metadata: Metadata = { title: "Full mock" };

export const dynamic = "force-dynamic";

// Listening 4 × 10 min, Reading 3 × 20 min, Writing 60 min for both tasks.
const MOCK_MINUTES = 160;

const ctaClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]";

export default async function FullMockIndexPage() {
  const session = await requireAuth("/full-mock");
  const [cookieStore, access] = await Promise.all([
    cookies(),
    getSubscriptionAccess(session.user.id),
  ]);
  const plan = openFullMockPlan(
    cookieStore.get(FULL_MOCK_COOKIE)?.value,
    session.user.id,
  );
  const [progress, availability, history] = await Promise.all([
    plan && plan.steps.length
      ? getFullMockProgress(session.user.id, plan)
      : null,
    getFullMockAvailability(
      session.user.id,
      access.entitlements.fullMockEveryDays,
    ),
    getFullMockHistory(session.user.id),
  ]);

  return (
    <StudentShell
      title="Full Mock"
      description="A complete Listening, Reading and Writing mock, put together from tests you haven't done yet."
    >
      {progress && progress.steps.length ? (
        <ActiveMock progress={progress} availability={availability} />
      ) : (
        <StartMock availability={availability} />
      )}
      <MockHistory history={history} />
    </StudentShell>
  );
}

function StartMock({ availability }: { availability: FullMockAvailability }) {
  return (
    <section className="pn-learner-hero rounded-[28px] p-6 sm:p-10 lg:p-12">
      <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
        <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
        Full mock
      </p>
      <h2 className="mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
        A new mock,{" "}
        <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
          every time
        </span>
      </h2>
      <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
        We pick four Listening parts, three Reading passages and both Writing
        tasks at random, skipping anything you have already done.
      </p>
      <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-white/80">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
          <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
          About {MOCK_MINUTES} minutes
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
          <PrepNovaIcon name="all-tests" className="h-3.5 w-3.5" />4 sections
        </span>
      </div>
      <div className="mt-8">
        {availability.canStartNew || availability.canRepick ? (
          <form action="/api/full-mock/plan" method="post">
            <input type="hidden" name="action" value="start" />
            <button type="submit" className={ctaClass}>
              Build my full mock
              <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <NextMockNotice nextAt={availability.nextAt} />
        )}
      </div>
    </section>
  );
}

function ActiveMock({
  progress,
  availability,
}: {
  progress: FullMockProgress;
  availability: FullMockAvailability;
}) {
  const total = progress.stages.length;
  const completed = progress.stages.filter(
    (stage) => stage.status === "done",
  ).length;
  const percent = Math.round((completed / total) * 100);
  const next = progress.nextStage;
  const finished = !next;
  const done = progress.stages.filter((stage) => stage.status === "done");
  const pending = progress.stages.filter((stage) => stage.status !== "done");

  return (
    <>
      <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8 lg:p-10">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
              {finished ? "Full mock complete" : "Your full mock"}
            </span>
            <h2 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              {finished ? (
                <>
                  Overall band{" "}
                  <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                    {progress.bands.overall != null
                      ? formatBand(progress.bands.overall)
                      : "pending"}
                  </span>
                </>
              ) : (
                <>
                  {completed} of {total}{" "}
                  <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                    steps done
                  </span>
                </>
              )}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
              {finished
                ? progress.bands.overall != null
                  ? "Every section is finished."
                  : "The overall band appears once both Writing tasks are scored."
                : `Next: ${next.label}`}
            </p>
            <div
              className="mt-5 h-2 max-w-md overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Full mock progress"
            >
              <div
                className="h-full rounded-full bg-white"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          <div className="grid gap-2 lg:justify-items-end">
            {next ? (
              <Link href={next.href} className={ctaClass}>
                {next.status === "in-progress" ? "Continue" : "Start"}{" "}
                {next.label}
                <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
              </Link>
            ) : availability.canStartNew ? (
              <form action="/api/full-mock/plan" method="post">
                <input type="hidden" name="action" value="start" />
                <button type="submit" className={ctaClass}>
                  Build a new mock
                  <PrepNovaIcon name="refresh" className="h-4 w-4" />
                </button>
              </form>
            ) : (
              <NextMockNotice nextAt={availability.nextAt} />
            )}
          </div>
        </div>
      </section>

      <BandSummary progress={progress} />

      <section
        className="glass-panel rounded-3xl border p-5 sm:p-6"
        aria-labelledby="mock-steps-title"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="mock-steps-title" className="text-lg font-bold">
            Your mock
          </h2>
          {!finished && availability.canRepick ? (
            <form action="/api/full-mock/plan" method="post">
              <input type="hidden" name="action" value="start" />
              <button
                type="submit"
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-border px-4 text-xs font-semibold text-muted-foreground transition hover:border-primary/40 hover:text-primary"
              >
                <PrepNovaIcon name="refresh" className="h-3.5 w-3.5" />
                Pick different tests
              </button>
            </form>
          ) : null}
        </div>

        {done.length ? (
          <div className="mt-5 rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-700 dark:text-emerald-300">
              Completed · {done.length} of {total}
            </p>
            <ul className="mt-3 divide-y divide-border/60">
              {done.map((stage) => (
                <DoneRow key={stage.key} stage={stage} />
              ))}
            </ul>
          </div>
        ) : null}

        {pending.length ? (
          <ol className="mt-4 grid gap-2">
            {pending.map((stage) => (
              <StepRow
                key={stage.key}
                step={stage}
                isNext={stage.key === next?.key}
              />
            ))}
          </ol>
        ) : null}
      </section>
    </>
  );
}

function BandSummary({ progress }: { progress: FullMockProgress }) {
  const { bands, raw } = progress;
  const task1 =
    progress.steps.find((step) => step.key === "W1")?.band ?? null;
  const task2 =
    progress.steps.find((step) => step.key === "W2")?.band ?? null;
  if (
    bands.listening == null &&
    bands.reading == null &&
    task1 == null &&
    task2 == null
  ) {
    return null;
  }

  const writingMean =
    task1 != null && task2 != null ? (task1 + task2 * 2) / 3 : null;
  const rows = [
    {
      label: "Listening",
      band: bands.listening,
      detail: raw.listening
        ? `${raw.listening.correct}/${raw.listening.total} correct`
        : "Not finished yet",
    },
    {
      label: "Reading",
      band: bands.reading,
      detail: raw.reading
        ? `${raw.reading.correct}/${raw.reading.total} correct`
        : "Not finished yet",
    },
    {
      label: "Writing",
      band: bands.writing,
      detail:
        writingMean != null
          ? `(Task 1 ${task1!.toFixed(1)} + 2 × Task 2 ${task2!.toFixed(1)}) ÷ 3 = ${
              Math.round(writingMean * 100) / 100
            }`
          : `Task 1 ${task1 != null ? task1.toFixed(1) : "—"} · Task 2 ${
              task2 != null ? task2.toFixed(1) : "—"
            } · Task 2 counts double`,
    },
  ];
  const available = rows
    .map((row) => row.band)
    .filter((band): band is number => band != null);

  return (
    <section
      className="glass-panel rounded-3xl border p-5 sm:p-6"
      aria-labelledby="mock-bands-title"
    >
      <h2 id="mock-bands-title" className="text-lg font-bold">
        Band breakdown
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className="rounded-2xl border border-border bg-card p-4"
          >
            <dt className="text-sm font-semibold text-muted-foreground">
              {row.label}
            </dt>
            <dd className="mt-1 text-3xl font-bold tracking-tight">
              {row.band != null ? formatBand(row.band) : "—"}
            </dd>
            <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">
              {row.detail}
            </p>
          </div>
        ))}
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <dt className="text-sm font-semibold text-primary">Overall</dt>
          <dd className="mt-1 text-3xl font-bold tracking-tight text-primary">
            {bands.overall != null ? formatBand(bands.overall) : "—"}
          </dd>
          <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">
            {available.length === 3
              ? `(${available.map((band) => band.toFixed(1)).join(" + ")}) ÷ 3 = ${
                  Math.round(
                    (available.reduce((sum, band) => sum + band, 0) / 3) * 100,
                  ) / 100
                }`
              : "Mean of Listening, Reading and Writing"}
          </p>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Bands are rounded the IELTS way: .25 goes up to .5 and .75 up to the
        next whole band. Speaking is not part of this mock yet.
      </p>
    </section>
  );
}

function MockHistory({ history }: { history: FullMockHistoryItem[] }) {
  if (!history.length) return null;
  const date = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Tashkent",
  });
  const band = (value: number | null) =>
    value != null ? formatBand(value) : "—";

  return (
    <section
      className="glass-panel rounded-3xl border p-5 sm:p-6"
      aria-labelledby="mock-history-title"
    >
      <h2 id="mock-history-title" className="text-lg font-bold">
        Past mocks
      </h2>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="pb-2 font-semibold">Mock</th>
              <th className="pb-2 text-center font-semibold">Listening</th>
              <th className="pb-2 text-center font-semibold">Reading</th>
              <th className="pb-2 text-center font-semibold">Writing</th>
              <th className="pb-2 text-right font-semibold">Overall</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {history.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5">
                  <span className="font-bold">Mock #{item.number}</span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {date.format(item.completedAt)}
                  </span>
                </td>
                <td className="py-2.5 text-center">{band(item.listening)}</td>
                <td className="py-2.5 text-center">{band(item.reading)}</td>
                <td className="py-2.5 text-center">{band(item.writing)}</td>
                <td className="py-2.5 text-right font-bold text-primary">
                  {band(item.overall)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function NextMockNotice({ nextAt }: { nextAt: Date | null }) {
  const when = nextAt
    ? new Intl.DateTimeFormat("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "Asia/Tashkent",
      }).format(nextAt)
    : null;
  return (
    <div className="grid gap-2 lg:justify-items-end">
      <p className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold text-white">
        <PrepNovaIcon name="timer" className="h-4 w-4" />
        {when
          ? `Next full mock unlocks ${when}`
          : "Next full mock unlocks soon"}
      </p>
      <Link
        href="/pricing"
        className="text-xs font-semibold text-white/70 underline-offset-4 hover:text-white hover:underline"
      >
        No wait with Premium
      </Link>
    </div>
  );
}

function DoneRow({ stage }: { stage: FullMockStage }) {
  const icon = stage.skill.toLowerCase() as "listening" | "reading" | "writing";
  const score = [
    stage.band != null ? `Band ${formatBand(stage.band)}` : null,
    stage.correct != null && stage.total
      ? `${stage.correct}/${stage.total}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 first:pt-0 last:pb-0">
      <PrepNovaSkillIcon name={icon} className="h-8 w-8 shrink-0" />
      <span className="min-w-0 flex-1 text-sm font-bold">{stage.label}</span>
      <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
        {score || "Submitted"}
      </span>
      {stage.reviews.length ? (
        <span className="flex flex-wrap gap-1.5">
          {stage.reviews.map((review) => (
            <Link
              key={review.href}
              href={review.href}
              className="inline-flex min-h-8 items-center rounded-lg border border-border bg-card px-2.5 text-xs font-semibold transition hover:border-primary/40 hover:text-primary"
            >
              {stage.reviews.length > 1 ? review.label : "Review"}
            </Link>
          ))}
        </span>
      ) : null}
    </li>
  );
}

function StepRow({ step, isNext }: { step: FullMockStage; isNext: boolean }) {
  const icon = step.skill.toLowerCase() as "listening" | "reading" | "writing";

  return (
    <li
      className={`flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3.5 ${
        isNext ? "border-primary/40 bg-primary/5" : "border-border/70"
      }`}
    >
      <PrepNovaSkillIcon name={icon} className="h-10 w-10 shrink-0" />
      <div className="min-w-0 flex-1">
        <h3 className="text-sm font-bold">{step.label}</h3>
        <p className="truncate text-xs text-muted-foreground">{step.title}</p>
      </div>
      {step.status === "in-progress" ? (
        <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
          In progress
        </span>
      ) : null}
      <Link
        href={step.href}
        className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-bold transition ${
          isNext
            ? "bg-primary text-primary-foreground hover:brightness-110"
            : "bg-primary/10 text-primary hover:bg-primary/15"
        }`}
      >
        {step.status === "in-progress" ? "Continue" : "Start"}
        <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
      </Link>
    </li>
  );
}
