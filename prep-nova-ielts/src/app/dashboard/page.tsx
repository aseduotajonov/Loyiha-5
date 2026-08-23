import Link from "next/link";
import { redirect } from "next/navigation";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
  type PrepNovaSkillIconName,
} from "@/components/prepnova/prepnova-assets";
import { DashboardBandChart } from "@/components/student/dashboard-band-chart";
import { StudentShell } from "@/components/student/student-shell";
import {
  getDashboardData,
  type DashboardRecentAttempt,
  type DashboardSkillSummary,
} from "@/lib/dashboard";
import { requireAuth } from "@/lib/rbac";
import { getSafeInternalPath } from "@/lib/safe-redirect";

export const dynamic = "force-dynamic";

type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

export default async function DashboardPage() {
  const session = await requireAuth("/dashboard");
  if (!session.user.onboardingCompleted) redirect("/onboarding");
  const data = await getDashboardData(session.user.id);

  return (
    <StudentShell
      title={`${timeGreeting()}, ${firstName(data.user.displayName)}!`}
    >
      {data.partialIssues.length ? (
        <PartialDataNotice issues={data.partialIssues} />
      ) : null}

      <RecommendedAction data={data} />

      <section
        className="grid gap-[18px] xl:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]"
        aria-label="Band progress and overall band"
      >
        <div className="glass-panel min-h-[376px] overflow-hidden rounded-[22px] border p-5 sm:p-6">
          <DashboardBandChart
            series={data.trends}
            targetBand={data.user.targetBand}
            variant="compact"
          />
        </div>
        <OverallBandCard data={data} />
      </section>

      <UpcomingPlan data={data} />
      <RecentAttempts attempts={data.recentAttempts} />
    </StudentShell>
  );
}

function RecommendedAction({ data }: { data: DashboardData }) {
  const recommendation = data.recommendation;
  const route = getSafeInternalPath(recommendation.targetRoute, "/tests");
  return (
    <section
      className="action-spotlight glass-panel min-h-[258px] overflow-hidden rounded-[24px] border p-6 sm:p-7"
      aria-labelledby="next-action-title"
    >
      <p className="relative z-10 text-sm font-bold text-primary">
        Recommended next
      </p>
      <div className="relative z-10 mt-5 grid gap-5 sm:grid-cols-[6.5rem_minmax(0,1fr)] xl:min-h-[160px] xl:grid-cols-[6.5rem_minmax(0,1fr)_auto] xl:items-start">
        <span className="skill-icon-tile flex h-[6.25rem] w-[6.25rem] items-center justify-center rounded-full bg-white/65 xl:self-start">
          <PrepNovaSkillIcon
            name={(recommendation.skill ?? "learning") as PrepNovaSkillIconName}
            className="h-[5.25rem] w-[5.25rem]"
            priority
          />
        </span>
        <div className="xl:pt-2">
          <h2
            id="next-action-title"
            className="text-[2rem] font-bold leading-tight tracking-[-0.035em] text-foreground"
          >
            {recommendation.title}
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            {recommendation.reason}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
            {recommendation.estimatedMinutes ? (
              <span className="inline-flex items-center gap-1.5">
                <PrepNovaIcon name="timer" className="h-4 w-4 text-primary" />
                About {recommendation.estimatedMinutes} min
              </span>
            ) : null}
            <span className="capitalize">
              {recommendation.skill
                ? `${recommendation.skill} focus`
                : "All-skill baseline"}
            </span>
            <span>{recommendation.expectedOutcome}</span>
          </div>
          {recommendation.progressPercent != null ? (
            <div className="mt-4 flex max-w-xl items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/65">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${recommendation.progressPercent}%` }}
                />
              </div>
              <span className="text-xs font-bold text-foreground">
                {recommendation.progressPercent}%
              </span>
            </div>
          ) : null}
        </div>
        <Link
          href={route}
          prefetch={false}
          className="inline-flex min-h-[3.9rem] items-center justify-center gap-3 rounded-2xl bg-primary px-8 text-base font-bold text-white shadow-[0_12px_28px_rgba(36,91,255,0.25)] hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:col-start-2 sm:w-fit xl:col-start-auto xl:mb-1 xl:mr-8 xl:self-end"
          style={{ minWidth: 296 }}
        >
          {recommendation.actionLabel}
          <span className="grid h-9 w-9 place-items-center rounded-full bg-white text-primary">
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </span>
        </Link>
      </div>
    </section>
  );
}

function OverallBandCard({ data }: { data: DashboardData }) {
  const band = data.overall.band;
  const target = data.overall.targetBand;
  const percent =
    band == null ? 0 : Math.min(Math.max((band / 9) * 100, 0), 100);
  return (
    <article className="glass-card min-h-[376px] rounded-[22px] border p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold">Current band</h2>
          <p className="mt-1 text-[10px] font-semibold text-muted-foreground">
            Latest verified result by skill
          </p>
        </div>
        <span className="rounded-lg bg-primary-subtle px-2.5 py-1.5 text-[10px] font-bold text-primary">
          Target {target == null ? "not set" : target.toFixed(1)}
        </span>
      </div>
      <div className="mt-3 grid items-center gap-5 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <div
          className="mx-auto flex h-44 w-44 items-center justify-center rounded-full p-2.5 shadow-[0_14px_32px_rgba(36,91,255,0.14)]"
          style={{
            background: `conic-gradient(var(--primary) ${percent}%, #e9eef6 ${percent}% 100%)`,
          }}
          aria-label={
            band == null
              ? "No overall band yet"
              : `Current overall band ${band.toFixed(1)} out of 9`
          }
        >
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white/90 shadow-[inset_0_1px_0_#fff]">
            <span className="text-4xl font-bold tracking-tight">
              {band == null ? "—" : band.toFixed(1)}
            </span>
            <span className="mt-1 text-[10px] font-semibold text-muted-foreground">
              Overall
            </span>
          </div>
        </div>
        <div className="grid divide-y divide-border/55">
          {data.skills.map((skill) => (
            <SkillSummaryRow key={skill.skill} skill={skill} />
          ))}
        </div>
      </div>
      <p className="mt-4 rounded-xl bg-primary-subtle/70 px-3 py-2.5 text-[11px] leading-5 text-muted-foreground">
        {band == null
          ? "Complete a scored four-skill activity before an overall band is shown."
          : data.overall.gap != null && data.overall.gap > 0
            ? `Keep practising to close the ${data.overall.gap.toFixed(1)} band gap to your target.`
            : "Your latest complete result meets the target currently saved in your profile."}
      </p>
    </article>
  );
}

const skillStyles = {
  listening: {
    tone: "bg-listening-subtle text-listening",
    route: "/tests/listening",
  },
  reading: { tone: "bg-reading-subtle text-reading", route: "/tests/reading" },
  writing: { tone: "bg-writing-subtle text-writing", route: "/writing" },
  speaking: { tone: "bg-speaking-subtle text-speaking", route: "/speaking" },
} as const;

function SkillSummaryRow({ skill }: { skill: DashboardSkillSummary }) {
  const style = skillStyles[skill.skill];
  return (
    <Link
      href={style.route}
      prefetch={false}
      className="flex min-h-11 items-center gap-2 py-2 text-xs font-semibold focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.tone}`}
      >
        <PrepNovaIcon name={skill.skill} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate text-muted-foreground">
        {skill.label}
      </span>
      <span className="text-sm font-bold text-foreground">
        {skill.band == null ? "—" : skill.band.toFixed(1)}
      </span>
      <Change value={skill.change} />
    </Link>
  );
}

function UpcomingPlan({ data }: { data: DashboardData }) {
  return (
    <section
      className="glass-panel grid min-h-[84px] gap-3 rounded-[20px] border px-4 py-3 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:px-5"
      aria-labelledby="upcoming-plan-title"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-subtle text-primary">
          <PrepNovaIcon name="calendar" className="h-5 w-5" />
        </span>
        <div>
          <h2 id="upcoming-plan-title" className="text-xs font-bold">
            Upcoming plan
          </h2>
          <p className="text-[10px] text-muted-foreground">
            Your next scheduled learning steps
          </p>
        </div>
      </div>

      {data.upcomingPlan.length ? (
        <div className="grid divide-y divide-border/55 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {data.upcomingPlan.map((item) => {
            const route = getSafeInternalPath(item.actionRoute, "/study-plan");
            return (
              <Link
                key={item.id}
                href={route}
                prefetch={false}
                className="min-w-0 px-3 py-2 focus-visible:rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="block text-[10px] font-semibold text-muted-foreground">
                  {item.dueDate ? formatShortDate(item.dueDate) : "Unscheduled"}
                  {item.durationMinutes ? ` · ${item.durationMinutes} min` : ""}
                </span>
                <span className="mt-0.5 block truncate text-xs font-bold text-foreground">
                  {item.title}
                </span>
              </Link>
            );
          })}
        </div>
      ) : (
        <p className="px-3 text-xs text-muted-foreground">
          No upcoming task is scheduled. Generate or update your plan when you
          are ready.
        </p>
      )}

      <Link
        href="/study-plan"
        prefetch={false}
        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        View plan
        <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}

function RecentAttempts({ attempts }: { attempts: DashboardRecentAttempt[] }) {
  return (
    <section
      className="glass-panel rounded-[22px] border p-5 sm:p-6"
      aria-labelledby="recent-attempts-title"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-attempts-title" className="text-sm font-bold">
          Recent Attempts
        </h2>
        <Link
          href="/progress"
          prefetch={false}
          className="inline-flex min-h-10 items-center px-1 text-xs font-bold text-primary"
        >
          View all
        </Link>
      </div>
      {attempts.length ? (
        <div className="mt-4 grid gap-4 lg:grid-cols-3">
          {attempts.slice(0, 3).map((attempt) => (
            <RecentCard key={attempt.id} attempt={attempt} />
          ))}
        </div>
      ) : (
        <div className="mt-3 rounded-lg border border-dashed border-border p-6 text-center">
          <PrepNovaIcon
            name="check"
            className="mx-auto h-6 w-6 text-muted-foreground"
          />
          <p className="mt-2 text-sm font-bold">No attempts yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Start a published activity and its saved state will appear here.
          </p>
          <Link
            href="/tests"
            prefetch={false}
            className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-white"
          >
            Browse tests
            <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}
    </section>
  );
}

function RecentCard({ attempt }: { attempt: DashboardRecentAttempt }) {
  const normalizedSkill = attempt.skill.toLowerCase();
  const icon = normalizedSkill.includes("listening")
    ? "listening"
    : normalizedSkill.includes("reading")
      ? "reading"
      : normalizedSkill.includes("writing")
        ? "writing"
        : normalizedSkill.includes("speaking")
          ? "speaking"
          : "full-mock";
  const tone = normalizedSkill.includes("listening")
    ? skillStyles.listening.tone
    : normalizedSkill.includes("reading")
      ? skillStyles.reading.tone
      : normalizedSkill.includes("writing")
        ? skillStyles.writing.tone
        : normalizedSkill.includes("speaking")
          ? skillStyles.speaking.tone
          : "bg-primary-subtle text-primary";
  return (
    <article className="quiet-row rounded-xl p-4">
      <div className="flex gap-3">
        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${tone}`}
        >
          <PrepNovaIcon name={icon} className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{attempt.title}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {attempt.skill}
          </p>
        </div>
        <p className="text-xl font-bold">
          {attempt.band == null ? "—" : attempt.band.toFixed(1)}
        </p>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-3">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <PrepNovaIcon name="calendar" className="h-3.5 w-3.5" />
          {formatDate(attempt.date)}
        </span>
        <Link
          href={attempt.actionRoute}
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-1 px-1 text-xs font-bold text-primary"
        >
          {attempt.actionLabel}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

function PartialDataNotice({ issues }: { issues: string[] }) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning-subtle p-4 text-sm"
    >
      <PrepNovaIcon
        name="warning"
        className="mt-0.5 h-4 w-4 shrink-0 text-warning"
      />
      <p className="leading-6">
        Some dashboard data is temporarily unavailable: {issues.join(", ")}.
        Available verified records are still shown.
      </p>
    </div>
  );
}

function Change({ value }: { value: number | null }) {
  if (value == null || value === 0)
    return <span className="text-xs text-muted-foreground">—</span>;
  const positive = value > 0;
  return (
    <span
      className={`inline-flex items-center gap-1 text-xs font-bold ${positive ? "text-reading" : "text-destructive"}`}
    >
      <PrepNovaIcon
        name="arrow-up-right"
        className={`h-3.5 w-3.5 ${positive ? "" : "rotate-90"}`}
      />
      {Math.abs(value).toFixed(1)}
    </span>
  );
}
function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}
function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(new Date(value));
}
function firstName(value: string) {
  return value.trim().split(/\s+/)[0] || "Student";
}
function timeGreeting() {
  const hour = new Date().getHours();
  return hour < 12
    ? "Good morning"
    : hour < 18
      ? "Good afternoon"
      : "Good evening";
}
