import Link from "next/link";
import { redirect } from "next/navigation";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { DashboardBandChart } from "@/components/student/dashboard-band-chart";
import { StudentShell } from "@/components/student/student-shell";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import {
  getDashboardData,
  type DashboardRecentAttempt,
  type DashboardSkillSummary,
} from "@/lib/dashboard";
import { requireAuth } from "@/lib/rbac";
import { getSafeInternalPath } from "@/lib/safe-redirect";

export const dynamic = "force-dynamic";
type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
const panel =
  "rounded-3xl border border-border/80 bg-card shadow-[0_6px_24px_rgba(36,60,110,0.06)] dark:shadow-none";
const textLink =
  "inline-flex min-h-10 items-center gap-2 rounded-lg text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

export default async function DashboardPage() {
  const session = await requireAuth("/dashboard");
  if (!session.user.onboardingCompleted) redirect("/onboarding");
  const data = await getDashboardData(session.user.id);
  // While Speaking is closed, its card would only show a frozen old score.
  const skills = data.skills.filter(
    (skill) => SPEAKING_ENABLED || skill.skill !== "speaking",
  );
  return (
    <StudentShell
      title={`${timeGreeting()}, ${data.user.displayName.trim().split(/\s+/)[0] || "Student"}!`}
    >
      {data.partialIssues.length ? (
        <div
          role="status"
          className="rounded-xl border border-warning/25 bg-warning-subtle p-4 text-sm"
        >
          Some dashboard data is temporarily unavailable:{" "}
          {data.partialIssues.join(", ")}. Available records are still shown.
        </div>
      ) : null}
      <section aria-labelledby="performance-title" className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="performance-title"
              className="text-lg font-bold tracking-tight"
            >
              Performance overview
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Your latest assessed scores, on the IELTS 0–9 scale.
            </p>
          </div>
          <Link href="/progress" className={textLink}>
            Explore results{" "}
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>
        <div
          className={`grid grid-cols-2 gap-3 ${
            skills.length === 4
              ? "xl:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]"
              : // Three skills leave the last card alone in a two-column row:
                // let it span the row until the xl layout puts all in one line.
                "xl:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))] [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1"
          }`}
        >
          <OverallBandCard data={data} />
          {skills.map((skill) => (
            <SkillCard key={skill.skill} skill={skill} />
          ))}
        </div>
      </section>
      <section
        className={`${panel} min-w-0 p-5 sm:p-6`}
        aria-label="Score history"
      >
        <DashboardBandChart
          series={data.trends}
          targetBand={data.user.targetBand}
          variant="compact"
        />
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2.25fr)_minmax(0,1fr)]">
        <RecentAttempts attempts={data.recentAttempts} />
        <RecommendedAction data={data} />
      </div>
    </StudentShell>
  );
}

function OverallBandCard({ data }: { data: DashboardData }) {
  const { band, targetBand, gap } = data.overall;
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const progress = band == null ? 0 : Math.min(band / 9, 1);
  return (
    <article className="relative col-span-2 flex flex-col overflow-hidden rounded-3xl bg-gradient-to-br from-primary via-[#4f46e5] to-[#7c3aed] p-5 text-white shadow-[0_18px_40px_rgba(79,70,229,0.32)] xl:col-span-1">
      <div
        className="absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl"
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white/80">Overall band</h3>
          {band == null ? (
            <p className="mt-3 text-2xl font-bold tracking-tight">
              Not assessed yet
            </p>
          ) : (
            <p className="mt-2 flex items-baseline gap-1.5">
              <strong className="text-5xl font-bold tracking-[-0.05em] tabular-nums">
                {band.toFixed(1)}
              </strong>
              <span className="text-sm text-white/70">/ 9</span>
            </p>
          )}
        </div>
        <svg
          viewBox="0 0 80 80"
          className="h-20 w-20 shrink-0"
          role="img"
          aria-label={
            band == null
              ? "No overall band yet"
              : `Overall band ${band.toFixed(1)} of 9`
          }
        >
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="rgba(255,255,255,0.2)"
            strokeWidth="8"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="white"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - progress)}
            transform="rotate(-90 40 40)"
          />
        </svg>
      </div>
      <div className="relative mt-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-white/20 px-2.5 py-1 font-semibold">
          Target {targetBand == null ? "not set" : targetBand.toFixed(1)}
        </span>
        {gap != null ? (
          <span className="font-semibold text-white/90">
            {gap > 0 ? `+${gap.toFixed(1)} needed` : "Target reached"}
          </span>
        ) : null}
      </div>
      {band == null ? (
        <Link
          href="/full-mock"
          className="relative mt-auto inline-flex min-h-10 items-center gap-2 pt-3 text-xs font-semibold text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Take a full mock{" "}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      ) : (
        <p className="relative mt-auto pt-3 text-[11px] text-white/70">
          {data.overall.assessmentType} · Practice estimate
        </p>
      )}
    </article>
  );
}

const skillStyles = {
  listening: {
    tone: "bg-listening-subtle text-listening-strong",
    bar: "bg-listening",
  },
  reading: { tone: "bg-reading-subtle text-reading-strong", bar: "bg-reading" },
  writing: { tone: "bg-writing-subtle text-writing-strong", bar: "bg-writing" },
  speaking: {
    tone: "bg-speaking-subtle text-speaking-strong",
    bar: "bg-speaking",
  },
} as const;

function SkillCard({ skill }: { skill: DashboardSkillSummary }) {
  const style = skillStyles[skill.skill];
  const gap =
    skill.band != null && skill.targetBand != null
      ? Math.max(skill.targetBand - skill.band, 0)
      : null;
  return (
    <Link
      href={getSafeInternalPath(skill.actionRoute, "/tests")}
      prefetch={false}
      className={`${panel} group flex min-w-0 flex-col p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-[0_16px_36px_rgba(36,60,110,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${style.tone}`}
        >
          <PrepNovaIcon name={skill.skill} className="h-4 w-4" />
        </span>
        <h3 className="text-sm font-semibold">{skill.label}</h3>
      </div>
      {skill.band == null ? (
        <>
          <p className="mb-3 mt-6 text-sm font-semibold text-muted-foreground">
            Not assessed yet
          </p>
          <p className="mt-auto pt-3 text-xs font-semibold text-primary">
            Start practice <span aria-hidden="true">→</span>
          </p>
        </>
      ) : (
        <>
          <p className="mb-3 mt-5 text-[2rem] font-bold leading-none tracking-[-0.04em] tabular-nums">
            {skill.band.toFixed(1)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              / 9
            </span>
          </p>
          <div
            className="relative h-2 rounded-full bg-muted"
            role="meter"
            aria-label={`${skill.label} band`}
            aria-valuemin={0}
            aria-valuemax={9}
            aria-valuenow={skill.band}
          >
            <div
              className={`h-full rounded-full ${style.bar}`}
              style={{
                width: `${Math.min(100, Math.max(0, (skill.band / 9) * 100))}%`,
              }}
            />
            {skill.targetBand != null ? (
              <span
                className="absolute -top-0.5 h-3 w-0.5 rounded-full bg-foreground/40"
                style={{ left: `${(skill.targetBand / 9) * 100}%` }}
              />
            ) : null}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {gap == null
              ? "No target set"
              : gap > 0
                ? `${gap.toFixed(1)} below target`
                : "Target reached"}
          </p>
          <div className="mt-auto pt-3">
            {skill.change != null ? (
              <Change value={skill.change} />
            ) : (
              <p className="text-[11px] text-muted-foreground">
                First comparable result
              </p>
            )}
            <p className="mt-1 text-[10px] text-muted-foreground">
              {skill.evaluationMethod}
            </p>
          </div>
        </>
      )}
    </Link>
  );
}

function RecommendedAction({ data }: { data: DashboardData }) {
  const item = data.recommendation;
  return (
    <section
      className="relative overflow-hidden rounded-3xl bg-[#0d1530] p-6 text-white"
      aria-labelledby="next-action-title"
    >
      <div
        className="absolute -right-16 -top-20 h-52 w-52 rounded-full bg-primary/50 blur-[70px]"
        aria-hidden="true"
      />
      <div className="relative">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-white/10">
            <PrepNovaIcon name={item.skill ?? "learning"} className="h-4 w-4" />
          </span>
          <h2
            id="next-action-title"
            className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/60"
          >
            Recommended next
          </h2>
        </div>
        <h3 className="mt-5 text-lg font-bold tracking-tight">{item.title}</h3>
        <p className="mt-2 text-[13px] leading-6 text-white/65">
          {item.reason}
        </p>
        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          {item.estimatedMinutes ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1">
              <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
              About {item.estimatedMinutes} min
            </span>
          ) : null}
          {item.progressPercent != null ? (
            <span className="rounded-full bg-white/10 px-2.5 py-1 font-semibold">
              {item.progressPercent}% complete · saved
            </span>
          ) : null}
        </div>
        <Link
          href={getSafeInternalPath(item.targetRoute, "/tests")}
          prefetch={false}
          className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-white px-3 text-sm font-bold text-[#0d1530] transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d1530] dark:bg-white dark:text-[#0d1530]"
        >
          {item.actionLabel}
          <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
        </Link>
        <Link
          href="/study-plan"
          className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg text-xs font-semibold text-white/75 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          View full plan{" "}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}

function RecentAttempts({ attempts }: { attempts: DashboardRecentAttempt[] }) {
  return (
    <section
      className={`${panel} min-w-0 p-5 sm:p-6`}
      aria-labelledby="recent-attempts-title"
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 id="recent-attempts-title" className="text-base font-bold">
            Recent attempts
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Results, feedback, and work in progress.
          </p>
        </div>
        <Link href="/progress" className={textLink}>
          View all <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
      {attempts.length ? (
        <div className="mt-3 divide-y divide-border/70">
          {attempts.slice(0, 5).map((attempt) => (
            <RecentRow key={attempt.id} attempt={attempt} />
          ))}
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-8 text-center">
          <PrepNovaIcon
            name="results"
            className="mx-auto h-6 w-6 text-primary"
          />
          <h3 className="mt-3 text-sm font-semibold">
            Your progress starts here
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Complete your first activity to see your score and feedback.
          </p>
          <Link href="/tests" className={`${textLink} mt-2`}>
            Browse tests →
          </Link>
        </div>
      )}
    </section>
  );
}

function RecentRow({ attempt }: { attempt: DashboardRecentAttempt }) {
  const skill = Object.keys(skillStyles).find(
    (key) => attempt.skill.toLowerCase() === key,
  ) as keyof typeof skillStyles | undefined;
  const state = {
    in_progress: "In progress",
    awaiting_evaluation: "Awaiting evaluation",
    abandoned: "Not completed",
    completed: "Not scored",
  }[attempt.status];
  return (
    <article className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl ${skill ? skillStyles[skill].tone : "bg-primary-subtle text-primary"}`}
        >
          <PrepNovaIcon name={skill ?? "full-mock"} className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold leading-5">{attempt.title}</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {attempt.skill} · {formatDate(attempt.date)}
          </p>
        </div>
      </div>
      <div className="text-right">
        {attempt.band == null ? (
          <span className="text-xs font-medium text-muted-foreground">
            {state}
          </span>
        ) : (
          <>
            <p className="whitespace-nowrap text-xs text-muted-foreground">
              Band{" "}
              <strong className="ml-1 text-xl font-bold text-foreground tabular-nums">
                {attempt.band.toFixed(1)}
              </strong>
            </p>
            {attempt.change != null ? <Change value={attempt.change} /> : null}
          </>
        )}
      </div>
      <Link
        href={getSafeInternalPath(attempt.actionRoute, "/progress")}
        prefetch={false}
        className={`${textLink} col-span-2 justify-self-end sm:col-span-1 sm:ml-2`}
      >
        {attempt.status === "completed" ? "View feedback" : attempt.actionLabel}
        <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
      </Link>
    </article>
  );
}

function Change({ value }: { value: number }) {
  return (
    <span
      className={`text-[11px] font-semibold ${value > 0 ? "text-reading-strong" : value < 0 ? "text-destructive" : "text-muted-foreground"}`}
    >
      {value === 0
        ? "No change"
        : `${value > 0 ? "↑ +" : "↓ "}${value.toFixed(1)}`}
      <span className="font-normal"> vs previous</span>
    </span>
  );
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}
function timeGreeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good morning"
    : hour < 18
      ? "Good afternoon"
      : "Good evening";
}
