import Link from "next/link";
import { cookies } from "next/headers";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import { MockReadinessChecks } from "@/components/mock/mock-readiness-checks";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand } from "@/lib/format";
import {
  FULL_MOCK_COOKIE,
  decodeFullMockPlan,
  getFullMockProgress,
  type FullMockProgress,
  type FullMockStage,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";
import { getSubscriptionAccess } from "@/lib/subscription";

export const dynamic = "force-dynamic";

// Listening 4 × 10 min, Reading 3 × 20 min, Writing 20 + 40 min.
const MOCK_MINUTES = 160;

const ctaClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]";

export default async function FullMockIndexPage() {
  const session = await requireAuth("/full-mock");
  const [cookieStore, access] = await Promise.all([
    cookies(),
    getSubscriptionAccess(session.user.id),
  ]);
  const canStart = access.entitlements.fullMockTests;
  const plan = decodeFullMockPlan(cookieStore.get(FULL_MOCK_COOKIE)?.value);
  const progress =
    plan && plan.steps.length
      ? await getFullMockProgress(session.user.id, plan)
      : null;

  return (
    <StudentShell
      title="Full Mock"
      description="A complete Listening, Reading and Writing mock, put together from tests you haven't done yet."
    >
      {progress && progress.steps.length ? (
        <ActiveMock progress={progress} />
      ) : (
        <StartMock canStart={canStart} />
      )}

      <section className="grid gap-5 xl:grid-cols-2">
        <MockReadinessChecks
          durationMinutes={MOCK_MINUTES}
          requiresAudio
          requiresMicrophone={false}
        />
        <HowItWorks />
      </section>

      <p className="rounded-3xl border border-dashed border-border px-5 py-4 text-xs leading-5 text-muted-foreground">
        PrepNova scores are preparation estimates, not official IELTS results.
      </p>
    </StudentShell>
  );
}

function StartMock({ canStart }: { canStart: boolean }) {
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
        {canStart ? (
          <form action="/api/full-mock/plan" method="post">
            <input type="hidden" name="action" value="start" />
            <button type="submit" className={ctaClass}>
              Build my full mock
              <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
            </button>
          </form>
        ) : (
          <Link href="/pricing" className={ctaClass}>
            Unlock with Premium
            <PrepNovaIcon name="premium" className="h-4 w-4" />
          </Link>
        )}
      </div>
    </section>
  );
}

function ActiveMock({ progress }: { progress: FullMockProgress }) {
  const total = progress.stages.length;
  const completed = progress.stages.filter((stage) => stage.status === "done").length;
  const percent = Math.round((completed / total) * 100);
  const next = progress.nextStage;
  const finished = !next;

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
                  ? "Every section is finished. Review each part below, or build a new mock with tests you haven't seen."
                  : "Every section is finished. The overall band appears once both Writing tasks have been scored."
                : `Next: ${next.label}. Listening and Reading each run as one test with all their parts; come back here when a section is done.`}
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
            ) : (
              <form action="/api/full-mock/plan" method="post">
                <input type="hidden" name="action" value="start" />
                <button type="submit" className={ctaClass}>
                  Build a new mock
                  <PrepNovaIcon name="refresh" className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <BandTile
          label="Listening"
          band={progress.bands.listening}
          detail={rawDetail(progress.raw.listening)}
        />
        <BandTile
          label="Reading"
          band={progress.bands.reading}
          detail={rawDetail(progress.raw.reading)}
        />
        <BandTile
          label="Writing"
          band={progress.bands.writing}
          detail="Task 2 counts double"
        />
        <BandTile
          label="Overall"
          band={progress.bands.overall}
          detail="Average of the three skills"
          highlight
        />
      </section>

      <section
        className="glass-panel rounded-3xl border p-5 sm:p-6"
        aria-labelledby="mock-steps-title"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
              Your mock
            </p>
            <h2 id="mock-steps-title" className="mt-2 text-lg font-bold">
              Sections in exam order
            </h2>
          </div>
          {!finished ? (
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
        <ol className="mt-5 grid gap-2">
          {progress.stages.map((stage, index) => (
            <StepRow
              key={stage.key}
              step={stage}
              index={index}
              isNext={stage.key === next?.key}
            />
          ))}
        </ol>
      </section>
    </>
  );
}

function StepRow({
  step,
  index,
  isNext,
}: {
  step: FullMockStage;
  index: number;
  isNext: boolean;
}) {
  const icon = step.skill.toLowerCase() as "listening" | "reading" | "writing";
  const score =
    step.status === "done"
      ? step.correct != null && step.total
        ? `${step.correct}/${step.total} correct`
        : step.band != null
          ? `Band ${formatBand(step.band)}`
          : "Submitted"
      : null;

  return (
    <li
      className={`grid gap-3 rounded-2xl border px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center ${
        isNext ? "border-primary/40 bg-primary/5" : "border-border/70"
      }`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="relative shrink-0">
          <PrepNovaSkillIcon name={icon} className="h-10 w-10" />
          {step.status === "done" ? (
            <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full bg-emerald-500 text-white ring-2 ring-card">
              <PrepNovaIcon name="check" className="h-3 w-3" />
            </span>
          ) : null}
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
            {index + 1}. {step.label}
          </p>
          <h3 className="truncate text-sm font-bold">{step.title}</h3>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {score ? (
          <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {score}
          </span>
        ) : step.status === "in-progress" ? (
          <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
            In progress
          </span>
        ) : null}
        {step.status === "done" && step.reviews.length ? (
          step.reviews.map((review) => (
            <Link
              key={review.href}
              href={review.href}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border px-3 text-xs font-bold transition hover:border-primary/40 hover:text-primary"
            >
              {step.reviews.length > 1 ? review.label : "Review"}
            </Link>
          ))
        ) : (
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
        )}
      </div>
    </li>
  );
}

function BandTile({
  label,
  band,
  detail,
  highlight = false,
}: {
  label: string;
  band: number | null;
  detail: string | null;
  highlight?: boolean;
}) {
  return (
    <article
      className={`rounded-3xl border p-5 ${
        highlight ? "border-primary/30 bg-primary/5" : "surface-card border-border"
      }`}
    >
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </p>
      <p
        className={`mt-2 text-3xl font-bold ${band != null ? (highlight ? "text-primary" : "text-foreground") : "text-muted-foreground/60"}`}
      >
        {band != null ? formatBand(band) : "—"}
      </p>
      {detail ? (
        <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
      ) : null}
    </article>
  );
}

function HowItWorks() {
  const points = [
    [
      "Fresh tests first",
      "Each part comes from the question bank at random, skipping anything you've already finished.",
    ],
    [
      "Repeats only when needed",
      "When a part has nothing new left, you get the one you've done the fewest times and scored lowest on.",
    ],
    [
      "One sitting per skill",
      "All four Listening parts play as one 40-minute test and the three Reading passages share one 60-minute timer, like the real exam.",
    ],
    [
      "One band at the end",
      "Listening and Reading are marked out of 40, Writing from your AI-scored tasks.",
    ],
  ] as const;
  return (
    <section
      className="glass-panel rounded-3xl border p-5 sm:p-6"
      aria-labelledby="mock-how-title"
    >
      <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
        How it works
      </p>
      <h2 id="mock-how-title" className="mt-2 text-lg font-bold">
        Built from your question bank
      </h2>
      <ul className="mt-5 grid gap-4">
        {points.map(([title, body], index) => (
          <li key={title} className="flex gap-3">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-bold text-primary">
              {index + 1}
            </span>
            <span>
              <span className="block text-sm font-bold">{title}</span>
              <span className="block text-xs leading-5 text-muted-foreground">
                {body}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function rawDetail(raw: { correct: number; total: number } | null) {
  return raw ? `${raw.correct}/${raw.total} correct` : null;
}
