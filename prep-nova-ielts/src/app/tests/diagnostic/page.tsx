import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Clock3,
  Gauge,
  Headphones,
  Layers,
  Lock,
  PenLine,
  Target,
} from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand } from "@/lib/format";
import {
  DIAGNOSTIC_MINUTES,
  DIAGNOSTIC_TOTAL_MINUTES,
  finalizeDiagnostic,
  getDiagnosticAvailability,
  getDiagnosticHistory,
  getDiagnosticProgress,
  getLatestDiagnosticRun,
  type DiagnosticProgress,
  type DiagnosticStage,
} from "@/lib/diagnostic-plan";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Diagnostic test" };

export const dynamic = "force-dynamic";

const ctaClass =
  "inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]";

export default async function DiagnosticPage() {
  const session = await requireAuth("/tests/diagnostic");
  const userId = session.user.id;

  let run = await getLatestDiagnosticRun(userId);
  let progress: DiagnosticProgress | null = null;
  if (run && !run.completedAt) {
    progress = await getDiagnosticProgress(userId, run);
    run = await finalizeDiagnostic(userId, run, progress);
  }
  const openRun = run && !run.completedAt && progress?.stages.length ? run : null;
  const [availability, history] = await Promise.all([
    getDiagnosticAvailability(userId, openRun, openRun ? progress : null),
    getDiagnosticHistory(userId),
  ]);
  const { usage } = availability;
  const latest = history[0] ?? null;
  const usagePercent =
    usage.limit && usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  return (
    <StudentShell
      title="Focused Diagnostic"
      description="Take a short IELTS diagnostic and save a current-band estimate to your dashboard."
    >
      {openRun && progress ? (
        <ActiveDiagnostic progress={progress} canRepick={availability.canRepick} />
      ) : (
        <StartDiagnostic
          canStart={availability.canStartNew}
          latest={latest}
        />
      )}

      <section className="grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <div className="grid content-start gap-4">
          <div className="surface-card rounded-3xl border p-6">
            <h3 className="text-lg font-bold text-foreground">How the diagnostic works</h3>
            <ol className="mt-4 grid gap-3">
              {[
                `Listening: one recorded part, ${DIAGNOSTIC_MINUTES.LISTENING} minutes.`,
                `Reading: one passage, ${DIAGNOSTIC_MINUTES.READING} minutes.`,
                `Writing Task 1: a 150-word report, ${DIAGNOSTIC_MINUTES.WRITING} minutes, marked by AI.`,
                "Your overall band is saved to the dashboard as your starting point.",
              ].map((step, index) => (
                <li key={step} className="flex items-start gap-3 rounded-2xl bg-muted/40 p-3 text-sm text-foreground">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#7c3aed] text-xs font-bold text-white">
                    {index + 1}
                  </span>
                  <span className="pt-1">{step}</span>
                </li>
              ))}
            </ol>
            <p className="mt-4 text-xs leading-5 text-muted-foreground">
              Sections are picked at random from real IELTS-style tests you have not done yet. One part per skill gives
              an estimate, not an official score; a Full Mock gives the complete picture.
            </p>
          </div>

          {history.length ? (
            <div className="surface-card rounded-3xl border p-6">
              <h3 className="text-lg font-bold text-foreground">Past diagnostics</h3>
              <ul className="mt-4 grid gap-2">
                {history.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-sm"
                  >
                    <span className="text-muted-foreground">
                      {item.completedAt?.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                    <span className="flex flex-wrap gap-3 text-xs font-semibold text-muted-foreground">
                      <span>L {bandText(item.listeningBand)}</span>
                      <span>R {bandText(item.readingBand)}</span>
                      <span>W {bandText(item.writingBand)}</span>
                    </span>
                    <span className="font-bold tabular-nums text-foreground">
                      Overall {bandText(item.overallBand)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <aside className="surface-card grid content-start gap-4 rounded-3xl border p-6">
          <div>
            <h3 className="text-lg font-bold text-foreground">Monthly usage</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Diagnostics count separately from normal practice tests.
            </p>
          </div>
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted-foreground">Used this month</span>
              <span className="font-bold tabular-nums text-foreground">
                {usage.used}
                {usage.limit === null ? "" : ` / ${usage.limit}`}
              </span>
            </div>
            {usage.limit !== null ? (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${
                    availability.canStartNew ? "bg-gradient-to-r from-primary to-[#7c3aed]" : "bg-amber-500"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            ) : (
              <p className="mt-2 text-xs font-semibold text-primary">Unlimited on your plan</p>
            )}
          </div>
          <ul className="grid gap-2.5 border-t border-border pt-4">
            {[
              "Listening and Reading from the real test bank",
              "Writing Task 1 with AI band feedback",
              "Dashboard baseline update",
              "Answer review for every section",
            ].map((item) => (
              <li key={item} className="flex gap-2 text-sm text-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </StudentShell>
  );
}

function StartDiagnostic({
  canStart,
  latest,
}: {
  canStart: boolean;
  latest: { overallBand: number | null; listeningBand: number | null; readingBand: number | null; writingBand: number | null } | null;
}) {
  return (
    <section className="pn-learner-hero pn-tone-sky rounded-[28px] p-6 sm:p-8">
      <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
            <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
            Band check
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {latest ? "Check your band " : "Find your "}
            <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
              {latest ? "again" : "starting band"}
            </span>
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
            One Listening part, one Reading passage and Writing Task 1 — about {DIAGNOSTIC_TOTAL_MINUTES} minutes in the
            real exam format. Your result becomes the baseline on your dashboard.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {canStart ? (
              <form action="/api/diagnostic/plan" method="post">
                <button type="submit" className={ctaClass}>
                  {latest ? "Start a new diagnostic" : "Start diagnostic"}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            ) : (
              <Link href="/pricing?required=miniMocksMonthly" className={ctaClass}>
                <Lock className="h-4 w-4" aria-hidden="true" />
                Monthly limit reached
              </Link>
            )}
          </div>
        </div>
        <dl className="grid grid-cols-3 gap-3">
          <HeroStat icon={<Clock3 className="h-4 w-4" aria-hidden="true" />} label="Minutes" value={String(DIAGNOSTIC_TOTAL_MINUTES)} />
          <HeroStat icon={<Layers className="h-4 w-4" aria-hidden="true" />} label="Sections" value="3" />
          <HeroStat
            icon={<Target className="h-4 w-4" aria-hidden="true" />}
            label="Latest band"
            value={bandText(latest?.overallBand ?? null)}
          />
        </dl>
      </div>
    </section>
  );
}

function ActiveDiagnostic({ progress, canRepick }: { progress: DiagnosticProgress; canRepick: boolean }) {
  const done = progress.stages.filter((stage) => stage.status === "done").length;
  const next = progress.nextStage;

  return (
    <section className="pn-learner-hero pn-tone-sky rounded-[28px] p-6 sm:p-8">
      <div className="relative grid gap-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
              Your diagnostic · {done}/{progress.stages.length} done
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {next ? (
                <>
                  Next:{" "}
                  <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                    {next.label}
                  </span>
                </>
              ) : (
                "Working out your band"
              )}
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">
              {next
                ? "Finish each section in one sitting; your answers are saved as you go."
                : "Every section is finished. Your Writing feedback is still being prepared — refresh in a moment."}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {next ? (
              <Link href={next.href} className={ctaClass}>
                {next.status === "in-progress" ? "Continue" : "Start"} {next.label}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            ) : null}
            {canRepick ? (
              <form action="/api/diagnostic/plan" method="post">
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Pick other tests
                </button>
              </form>
            ) : null}
          </div>
        </div>

        <ol className="grid gap-3 md:grid-cols-3">
          {progress.stages.map((stage) => (
            <StageCard key={stage.key} stage={stage} />
          ))}
        </ol>
      </div>
    </section>
  );
}

function StageCard({ stage }: { stage: DiagnosticStage }) {
  const Icon = stage.skill === "LISTENING" ? Headphones : stage.skill === "READING" ? BookOpen : PenLine;
  const doneText =
    stage.band != null
      ? `Band ${formatBand(stage.band)}`
      : stage.correct != null && stage.total != null
        ? `${stage.correct}/${stage.total} correct`
        : "Submitted";

  return (
    <li className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-white/[0.07] p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-white">
          <Icon className="h-4 w-4 text-white/70" aria-hidden="true" />
          {stage.label}
        </span>
        {stage.status === "done" ? (
          <CheckCircle2 className="h-4 w-4 text-emerald-300" aria-label="Done" />
        ) : (
          <Circle className="h-4 w-4 text-white/40" aria-label={stage.status === "in-progress" ? "In progress" : "Not started"} />
        )}
      </div>
      <p className="line-clamp-2 text-xs leading-5 text-white/65">{stage.title}</p>
      <div className="mt-auto flex flex-wrap items-center gap-2 text-xs font-semibold">
        {stage.status === "done" ? (
          <>
            <span className="rounded-full bg-white/10 px-2.5 py-1 text-white">{doneText}</span>
            {stage.reviews.map((review) => (
              <Link key={review.href} href={review.href} className="text-[#c4b5fd] hover:underline">
                {review.label}
              </Link>
            ))}
          </>
        ) : (
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-white/75">
            {stage.status === "in-progress" ? "In progress" : "Not started"}
          </span>
        )}
      </div>
    </li>
  );
}

function HeroStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] p-4">
      <dt className="mt-1 text-xs font-medium text-white/60">{label}</dt>
      <dd className="flex items-center gap-1.5 text-2xl font-bold tabular-nums text-white">
        <span className="text-white/60">{icon}</span>
        {value}
      </dd>
    </div>
  );
}

function bandText(band: number | null) {
  return band != null ? formatBand(band) : "—";
}
