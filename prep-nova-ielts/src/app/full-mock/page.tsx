import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import {
  BandSummary,
  DoneRow,
} from "@/components/mock/full-mock-sections";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand } from "@/lib/format";
import {
  FULL_MOCK_SCOPES,
  fullMockCookieName,
  fullMockHeadlineBand,
  fullMockOverviewHref,
  fullMockScopeLabel,
  openFullMockPlan,
  parseFullMockScope,
  planScope,
  getFullMockAvailability,
  getFullMockHistory,
  getFullMockProgress,
  type FullMockAvailability,
  type FullMockHistoryItem,
  type FullMockProgress,
  type FullMockScope,
  type FullMockStage,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";
import { getSubscriptionAccess } from "@/lib/subscription";

export const metadata: Metadata = { title: "Full mock" };

export const dynamic = "force-dynamic";

const scopeCopy: Record<
  FullMockScope,
  {
    tab: string;
    minutes: number;
    size: string;
    heading: string;
    intro: string;
    build: string;
    description: string;
  }
> = {
  FULL: {
    tab: "Full mock",
    // Listening 4 × 10 min, Reading 3 × 20 min, Writing 60 min for both tasks.
    minutes: 160,
    size: "4 sections",
    heading: "A new mock,",
    intro:
      "We pick four Listening parts, three Reading passages and both Writing tasks at random, skipping anything you have already done.",
    build: "Build my full mock",
    description:
      "A complete Listening, Reading and Writing mock, put together from tests you haven't done yet.",
  },
  LISTENING: {
    tab: "Listening mock",
    minutes: 40,
    size: "4 parts · 40 questions",
    heading: "A full Listening test,",
    intro:
      "Parts 1 to 4, picked from recordings you haven't done yet, run as one 40-question test on one clock, just like the real Listening paper.",
    build: "Build my Listening mock",
    description:
      "The whole Listening paper on its own: four parts, 40 questions, one band.",
  },
  READING: {
    tab: "Reading mock",
    minutes: 60,
    size: "3 passages · 40 questions",
    heading: "A full Reading test,",
    intro:
      "Passages 1 to 3, picked from texts you haven't read yet, run as one 60-minute, 40-question test, just like the real Reading paper.",
    build: "Build my Reading mock",
    description:
      "The whole Reading paper on its own: three passages, 40 questions, one band.",
  },
};

const ctaClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-surface px-6 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]";

export default async function FullMockIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await requireAuth("/full-mock");
  const scope = parseFullMockScope((await searchParams).type);
  const [cookieStore, access] = await Promise.all([
    cookies(),
    getSubscriptionAccess(session.user.id),
  ]);
  const opened = openFullMockPlan(
    cookieStore.get(fullMockCookieName(scope))?.value,
    session.user.id,
  );
  const plan = opened && planScope(opened.steps) === scope ? opened : null;
  const [progress, availability, history] = await Promise.all([
    plan && plan.steps.length
      ? getFullMockProgress(session.user.id, plan)
      : null,
    getFullMockAvailability(
      session.user.id,
      access.entitlements.fullMockEveryDays,
      scope,
    ),
    getFullMockHistory(session.user.id, scope),
  ]);

  return (
    <StudentShell title="Full Mock" description={scopeCopy[scope].description}>
      <ScopeTabs current={scope} />
      {progress && progress.steps.length ? (
        <ActiveMock progress={progress} availability={availability} />
      ) : (
        <StartMock availability={availability} scope={scope} />
      )}
      <MockHistory history={history} scope={scope} />
    </StudentShell>
  );
}

/** Full mock, or the Listening / Reading paper on its own. */
function ScopeTabs({ current }: { current: FullMockScope }) {
  return (
    <nav className="flex gap-1.5 overflow-x-auto" aria-label="Mock type">
      {FULL_MOCK_SCOPES.map((scope) => (
        <Link
          key={scope}
          href={fullMockOverviewHref(scope)}
          aria-current={scope === current ? "page" : undefined}
          className={`inline-flex min-h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-bold transition ${
            scope === current
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
          }`}
        >
          {scope === "FULL" ? (
            <PrepNovaIcon name="full-mock" className="h-4 w-4" />
          ) : (
            <PrepNovaSkillIcon
              name={scope === "LISTENING" ? "listening" : "reading"}
              className="h-5 w-5"
            />
          )}
          {scopeCopy[scope].tab}
        </Link>
      ))}
    </nav>
  );
}

function StartFields({ scope }: { scope: FullMockScope }) {
  return (
    <>
      <input type="hidden" name="action" value="start" />
      <input type="hidden" name="type" value={scope.toLowerCase()} />
    </>
  );
}

function StartMock({
  availability,
  scope,
}: {
  availability: FullMockAvailability;
  scope: FullMockScope;
}) {
  const copy = scopeCopy[scope];
  return (
    <section className="pn-learner-hero rounded-[28px] p-6 sm:p-10 lg:p-12">
      <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
        <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
        {fullMockScopeLabel(scope)}
      </p>
      <h2 className="mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
        {copy.heading}{" "}
        <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
          every time
        </span>
      </h2>
      <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
        {copy.intro}
      </p>
      <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-white/80">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
          <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
          {scope === "FULL" ? "About " : ""}
          {copy.minutes} minutes
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
          <PrepNovaIcon name="all-tests" className="h-3.5 w-3.5" />
          {copy.size}
        </span>
      </div>
      <div className="mt-8">
        {availability.canStartNew || availability.canRepick ? (
          <form action="/api/full-mock/plan" method="post">
            <StartFields scope={scope} />
            <button type="submit" className={ctaClass}>
              {copy.build}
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
  const scope = progress.scope;
  const label = fullMockScopeLabel(scope);
  const headline = fullMockHeadlineBand(scope, progress.bands);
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
              {finished ? `${label} complete` : `Your ${label.toLowerCase()}`}
            </span>
            <h2 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              {finished ? (
                <>
                  {scope === "FULL"
                    ? "Overall band"
                    : `${scope === "LISTENING" ? "Listening" : "Reading"} band`}{" "}
                  <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                    {headline != null ? formatBand(headline) : "pending"}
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
                ? headline != null
                  ? scope === "FULL"
                    ? "Every section is finished."
                    : `${progress.raw[scope === "LISTENING" ? "listening" : "reading"]?.correct ?? 0} of ${
                        progress.raw[scope === "LISTENING" ? "listening" : "reading"]?.total ?? 40
                      } correct.`
                  : "The overall band appears once both Writing tasks are scored."
                : `Next: ${next.label}`}
            </p>
            <div
              className="mt-5 h-2 max-w-md overflow-hidden rounded-full bg-white/15"
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${label} progress`}
            >
              <div
                className="h-full rounded-full bg-surface"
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
                <StartFields scope={scope} />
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
            Your {label.toLowerCase()}
          </h2>
          {!finished && availability.canRepick ? (
            <form action="/api/full-mock/plan" method="post">
              <StartFields scope={scope} />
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

function MockHistory({
  history,
  scope,
}: {
  history: FullMockHistoryItem[];
  scope: FullMockScope;
}) {
  if (!history.length) return null;
  const columns = (
    [
      ["Listening", "listening"],
      ["Reading", "reading"],
      ["Writing", "writing"],
    ] as const
  ).filter(
    ([label]) => scope === "FULL" || label.toUpperCase() === scope,
  );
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
        Past {scope === "FULL" ? "mocks" : `${fullMockScopeLabel(scope).toLowerCase()}s`}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Open a mock to see its section scores and review every part.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[420px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="pb-2 font-semibold">Mock</th>
              {columns.map(([label]) => (
                <th
                  key={label}
                  className={`pb-2 font-semibold ${scope === "FULL" ? "text-center" : "text-right"}`}
                >
                  {label}
                </th>
              ))}
              {scope === "FULL" ? (
                <th className="pb-2 text-right font-semibold">Overall</th>
              ) : null}
              <th className="pb-2">
                <span className="sr-only">Details</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {history.map((item) => (
              <tr key={item.id} className="transition hover:bg-muted/40">
                <td className="py-2.5">
                  <Link
                    href={`/full-mock/history/${item.id}`}
                    className="font-bold hover:text-primary"
                  >
                    {scope === "FULL" ? "Mock" : fullMockScopeLabel(scope)} #
                    {item.number}
                  </Link>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {date.format(item.completedAt)}
                  </span>
                </td>
                {columns.map(([label, key]) => (
                  <td
                    key={label}
                    className={
                      scope === "FULL"
                        ? "py-2.5 text-center"
                        : "py-2.5 text-right font-bold text-primary"
                    }
                  >
                    {band(item[key])}
                  </td>
                ))}
                {scope === "FULL" ? (
                  <td className="py-2.5 text-right font-bold text-primary">
                    {band(item.overall)}
                  </td>
                ) : null}
                <td className="py-2.5 pl-3 text-right">
                  <Link
                    href={`/full-mock/history/${item.id}`}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg bg-primary-subtle px-3 text-xs font-bold text-primary transition hover:brightness-95"
                  >
                    Details
                    <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
                  </Link>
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
