import type { Metadata } from "next";
import Link from "next/link";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { ResultsGrowthChart } from "@/components/student/results-growth-chart";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import {
  getDashboardData,
  isFullMockPart,
  type DashboardFullMock,
} from "@/lib/dashboard";
import { formatBand, formatDate } from "@/lib/format";
import { estimateListeningBand } from "@/lib/listening";
import { estimateReadingBand } from "@/lib/reading";
import { requirePlanEntitlement } from "@/lib/rbac";
import { normalizeSpeakingEvaluation } from "@/lib/speaking";
import { getStudentProgress } from "@/lib/student-dashboard";
import { normalizeWritingEvaluation } from "@/lib/writing-evaluation";

export const metadata: Metadata = { title: "Progress" };

export const dynamic = "force-dynamic";

const tabs = [
  "overview",
  "listening",
  "reading",
  "writing",
  "speaking",
] as const;
type Tab = (typeof tabs)[number];

export default async function ProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ skill?: string; attempt?: string; mock?: string }>;
}) {
  const { session, access } = await requirePlanEntitlement("progressTracking");
  const params = await searchParams;
  const tab: Tab = tabs.includes(params.skill as Tab)
    ? (params.skill as Tab)
    : "overview";
  const [data, dashboard] = await Promise.all([
    getStudentProgress(session.user.id),
    getDashboardData(session.user.id, access),
  ]);
  // A full mock's parts are listed as the one mock they belong to.
  const scoredAttempts = data.attempts.filter(
    (attempt) =>
      attempt.result &&
      !isFullMockPart(
        dashboard.fullMockRuns,
        "test",
        attempt.testId,
        attempt.completedAt ?? attempt.startedAt,
      ),
  );
  const mocks = dashboard.fullMocks.filter(
    (mock) =>
      mock.band != null ||
      mock.bands.listening != null ||
      mock.bands.reading != null ||
      mock.bands.writing != null,
  );
  const entries: HistoryEntry[] = [
    ...scoredAttempts.map((attempt) => ({
      kind: "attempt" as const,
      id: attempt.id,
      date: attempt.completedAt ?? attempt.startedAt,
      attempt,
    })),
    ...mocks.map((mock) => ({
      kind: "mock" as const,
      id: mock.id,
      date: new Date(mock.date),
      mock,
    })),
  ].sort((left, right) => right.date.getTime() - left.date.getTime());
  const selectedEntry =
    (params.mock
      ? entries.find((entry) => entry.kind === "mock" && entry.id === params.mock)
      : params.attempt
        ? entries.find(
            (entry) => entry.kind === "attempt" && entry.id === params.attempt,
          )
        : null) ??
    entries[0] ??
    null;
  const selected =
    selectedEntry?.kind === "attempt" ? selectedEntry.attempt : null;
  const selectedMock = selectedEntry?.kind === "mock" ? selectedEntry.mock : null;
  const visibleEntries = (
    tab === "overview"
      ? entries
      : entries.filter((entry) =>
          entry.kind === "mock"
            ? mockScoreForTab(entry.mock, tab) != null
            : attemptMatchesSkill(entry.attempt, tab),
        )
  ).slice(0, 30);
  const criterionRows = selected ? buildCriterionRows(selected) : [];
  const selectedReviewHref = selectedMock
    ? selectedMock.detailRoute
    : selected
      ? reviewHref(selected)
      : null;
  const hero = selectedMock
    ? {
        title: selectedMock.title,
        date: new Date(selectedMock.date),
        ringLabel:
          selectedMock.scope === "FULL"
            ? "Overall"
            : selectedMock.scope === "LISTENING"
              ? "Listening"
              : "Reading",
        overall: selectedMock.band,
        listening: selectedMock.bands.listening,
        reading: selectedMock.bands.reading,
        writing: selectedMock.bands.writing,
        speaking: null,
      }
    : selected?.result
      ? attemptHero(selected)
      : null;
  const showSpeaking = SPEAKING_ENABLED || hero?.speaking != null;

  return (
    <StudentShell
      title="Results"
      description="Your latest score, how it is growing, and every saved attempt."
    >
      {hero ? (
        <>
          <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8">
            <div className="grid gap-6 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
              <OverallBandRing value={hero.overall} label={hero.ringLabel} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      {hero.title}
                    </h2>
                    <p className="mt-1 text-xs text-white/60">
                      {formatDate(hero.date)}
                      {dashboard.user.targetBand != null
                        ? ` · Target band ${formatBand(dashboard.user.targetBand)}`
                        : ""}
                    </p>
                  </div>
                  {selectedReviewHref ? (
                    <Link
                      href={selectedReviewHref}
                      prefetch={false}
                      className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-4 text-xs font-bold text-foreground transition hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
                    >
                      {selectedMock ? "Sections & review" : "Review answers"}
                      <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                    </Link>
                  ) : null}
                </div>
                <div
                  className={`mt-5 grid grid-cols-2 gap-2.5 ${
                    showSpeaking ? "sm:grid-cols-4" : "sm:grid-cols-3"
                  }`}
                >
                  <SelectedSkillSummary
                    name="listening"
                    value={hero.listening}
                  />
                  <SelectedSkillSummary
                    name="reading"
                    value={hero.reading}
                  />
                  <SelectedSkillSummary
                    name="writing"
                    value={hero.writing}
                  />
                  {showSpeaking ? (
                    <SelectedSkillSummary
                      name="speaking"
                      value={hero.speaking}
                    />
                  ) : null}
                </div>
              </div>
            </div>
            <p className="mt-5 text-[11px] text-white/50">
              PrepNova bands are preparation estimates, not official IELTS
              results.
            </p>
          </section>

          <ResultsGrowthChart
            series={dashboard.trends}
            targetBand={dashboard.user.targetBand}
          />

          {criterionRows.length ? (
            <section className="glass-panel rounded-3xl border p-5 sm:p-6">
              <h2 className="text-lg font-bold">Criteria</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Examiner criteria from this attempt&apos;s evaluation.
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {criterionRows.map((row) => (
                  <div
                    key={`${row.group}-${row.label}`}
                    className="rounded-2xl border border-border/70 px-4 py-3"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                          {row.group}
                        </span>
                        <span className="block truncate text-sm font-semibold">
                          {row.label}
                        </span>
                      </div>
                      <span className="text-lg font-bold tabular-nums text-primary">
                        {formatBand(row.value)}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-[#8b5cf6]"
                        style={{
                          width: `${Math.min(100, Math.max(0, ((row.value ?? 0) / 9) * 100))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      ) : (
        <section className="pn-learner-hero rounded-[28px] p-6 sm:p-10">
          <h2 className="max-w-xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
            No scored result yet
          </h2>
          <p className="mt-4 max-w-lg text-sm leading-6 text-white/70">
            Complete a scored test and your band, growth chart and history
            will appear here.
          </p>
          <Link
            href="/tests"
            prefetch={false}
            className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
          >
            Browse tests
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        </section>
      )}

      {entries.length ? (
        <section
          className="glass-panel rounded-3xl border p-5 sm:p-6"
          aria-labelledby="result-history-title"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 id="result-history-title" className="text-lg font-bold">
                History
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Select an attempt to see it above.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <nav
                className="flex gap-1 overflow-x-auto"
                aria-label="Result history skill"
              >
                {tabs
                  .filter((item) => SPEAKING_ENABLED || item !== "speaking")
                  .map((item) => (
                    <Link
                      key={item}
                      prefetch={false}
                      scroll={false}
                      href={historyHref(item, selectedEntry)}
                      aria-current={tab === item ? "page" : undefined}
                      className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-bold capitalize transition ${
                        tab === item
                          ? "border-primary/20 bg-primary/10 text-primary"
                          : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground"
                      }`}
                    >
                      {item === "overview" ? "All" : item}
                    </Link>
                  ))}
              </nav>
              {access.entitlements.downloadableReports ? (
                <a
                  href="/api/reports/progress"
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-bold text-primary transition hover:border-primary/30"
                >
                  <PrepNovaIcon name="download" className="h-3.5 w-3.5" />
                  CSV
                </a>
              ) : null}
            </div>
          </div>
          {visibleEntries.length ? (
            <ul className="mt-4 grid gap-1.5">
              {visibleEntries.map((entry) => {
                const isSelected =
                  entry.kind === selectedEntry?.kind &&
                  entry.id === selectedEntry.id;
                const href =
                  entry.kind === "mock"
                    ? entry.mock.detailRoute
                    : reviewHref(entry.attempt);
                const band =
                  entry.kind === "mock"
                    ? mockScoreForTab(entry.mock, tab)
                    : (scoreForTab(entry.attempt.result, tab) ??
                      partialSkillBand(entry.attempt)?.band ??
                      null);
                return (
                  <li
                    key={`${entry.kind}-${entry.id}`}
                    className={`flex items-center gap-3 rounded-2xl border px-4 py-2.5 transition ${
                      isSelected
                        ? "border-primary/30 bg-primary/5"
                        : "border-border/70 hover:bg-muted/40"
                    }`}
                  >
                    <Link
                      href={`/progress?${new URLSearchParams({
                        ...(tab === "overview" ? {} : { skill: tab }),
                        [entry.kind]: entry.id,
                      }).toString()}`}
                      prefetch={false}
                      aria-current={isSelected ? "true" : undefined}
                      className="min-w-0 flex-1"
                    >
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-semibold">
                          {entry.kind === "mock"
                            ? entry.mock.title
                            : entry.attempt.test.title}
                        </span>
                        {entry.kind === "mock" ? (
                          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-primary">
                            {mockStatusLabel(entry.mock)}
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(entry.date)}
                        {entry.kind === "mock" ? ` · ${mockScoreLine(entry.mock)}` : ""}
                      </span>
                    </Link>
                    <span className="w-12 text-right text-lg font-bold tabular-nums">
                      {formatBand(band)}
                    </span>
                    {href ? (
                      <Link
                        href={href}
                        prefetch={false}
                        className="inline-flex min-h-9 items-center rounded-lg bg-primary-subtle px-3 text-xs font-bold text-primary transition hover:brightness-95"
                      >
                        {entry.kind === "mock" ? "Details" : "Review"}
                      </Link>
                    ) : (
                      <span className="w-[66px]" aria-hidden="true" />
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No {tab} results yet.
            </p>
          )}
        </section>
      ) : null}
    </StudentShell>
  );
}

function historyHref(item: Tab, entry: HistoryEntry | null) {
  const query = new URLSearchParams();
  if (item !== "overview") query.set("skill", item);
  if (entry) query.set(entry.kind, entry.id);
  const value = query.toString();
  return value ? `/progress?${value}` : "/progress";
}

function OverallBandRing({
  value,
  label,
}: {
  value: number | null;
  label: string;
}) {
  const progress = value == null ? 0 : Math.min(Math.max(value / 9, 0), 1);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className="relative grid h-36 w-36 place-items-center"
      aria-label={
        value == null
          ? `${label} band not set`
          : `${label} band ${value.toFixed(1)} out of 9`
      }
    >
      <svg viewBox="0 0 128 128" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="progress-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#f0abfc" />
          </linearGradient>
        </defs>
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="10"
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="url(#progress-ring)"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - progress)}
          transform="rotate(-90 64 64)"
        />
      </svg>
      <div className="relative text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">
          {label}
        </p>
        <p className="mt-0.5 text-4xl font-bold tracking-tight text-white">
          {formatBand(value)}
        </p>
      </div>
    </div>
  );
}

function SelectedSkillSummary({
  name,
  value,
}: {
  name: "listening" | "reading" | "writing" | "speaking";
  value: number | null;
}) {
  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.07] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-surface">
          <PrepNovaSkillIcon name={name} className="h-7 w-7" />
        </span>
        {value == null ? (
          <p className="whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/60">
            No score
          </p>
        ) : (
          <p className="text-2xl font-bold tracking-tight text-white">
            {formatBand(value)}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs font-semibold capitalize text-white/70">
        {name}
      </p>
    </div>
  );
}

type Attempt = Awaited<
  ReturnType<typeof getStudentProgress>
>["attempts"][number];
type BreakdownRow = { group: string; label: string; value: number | null };
type HistoryEntry =
  | { kind: "attempt"; id: string; date: Date; attempt: Attempt }
  | { kind: "mock"; id: string; date: Date; mock: DashboardFullMock };

function mockScoreForTab(mock: DashboardFullMock, tab: Tab) {
  if (tab === "listening") return mock.bands.listening;
  if (tab === "reading") return mock.bands.reading;
  if (tab === "writing") return mock.bands.writing;
  if (tab === "speaking") return null;
  return mock.band;
}

function mockStatusLabel(mock: DashboardFullMock) {
  if (mock.status === "completed") return "Mock";
  if (mock.status === "awaiting_evaluation") return "Writing pending";
  if (mock.status === "in_progress") return "In progress";
  return "Not finished";
}

/** "L 6.5 · R 7.0 · W 6.0" for the mock's finished sections. */
function mockScoreLine(mock: DashboardFullMock) {
  if (mock.scope !== "FULL") {
    const raw = mock.scope === "LISTENING" ? mock.raw.listening : mock.raw.reading;
    return raw ? `${raw.correct}/${raw.total} correct` : "Not finished";
  }
  return [
    ["L", mock.bands.listening],
    ["R", mock.bands.reading],
    ["W", mock.bands.writing],
  ]
    .map(([label, band]) =>
      `${label} ${band != null ? formatBand(band as number) : "—"}`,
    )
    .join(" · ");
}

function attemptHero(attempt: Attempt) {
  const result = attempt.result!;
  const base = {
    title: attempt.test.title,
    date: attempt.completedAt ?? attempt.startedAt,
    ringLabel: "Overall",
    overall: result.bandScore,
    listening: result.listeningScore,
    reading: result.readingScore,
    writing: result.writingScore,
    speaking: result.speakingScore,
  };
  const partial = partialSkillBand(attempt);
  if (!partial) return base;
  // A single Listening/Reading part has no official band; show the same
  // indicative 40-question estimate the result page and dashboard use.
  return {
    ...base,
    ringLabel: partial.skill === "LISTENING" ? "Listening" : "Reading",
    overall: partial.band,
    listening: partial.skill === "LISTENING" ? partial.band : base.listening,
    reading: partial.skill === "READING" ? partial.band : base.reading,
  };
}

function partialSkillBand(attempt: Attempt) {
  const raw = attempt.result?.totalScore;
  const sections = attempt.test.sections;
  if (attempt.result?.bandScore != null || raw == null || sections.length !== 1) {
    return null;
  }
  const [section] = sections;
  if (section.skill !== "LISTENING" && section.skill !== "READING") return null;
  const total = section._count.questions;
  if (total <= 0 || total >= 40) return null;
  const scaled = Math.round((Math.min(raw, total) / total) * 40);
  return {
    skill: section.skill,
    band:
      section.skill === "LISTENING"
        ? estimateListeningBand(scaled)
        : estimateReadingBand(scaled),
  };
}

function attemptMatchesSkill(attempt: Attempt, tab: Exclude<Tab, "overview">) {
  const enumName = tab.toUpperCase();
  return (
    attempt.test.sections.some((section) => section.skill === enumName) ||
    scoreForTab(attempt.result, tab) != null
  );
}

function scoreForTab(result: Attempt["result"], tab: Tab) {
  if (!result) return null;
  if (tab === "listening") return result.listeningScore;
  if (tab === "reading") return result.readingScore;
  if (tab === "writing") return result.writingScore;
  if (tab === "speaking") return result.speakingScore;
  return result.bandScore;
}

function reviewHref(attempt: Attempt) {
  if (attempt.test.type === "FULL")
    return `/full-mock/${attempt.testId}/result?attemptId=${attempt.id}`;
  if (attempt.test.type === "DIAGNOSTIC")
    return `/tests/diagnostic/${attempt.testId}/result?attemptId=${attempt.id}`;
  const skill = attempt.test.sections[0]?.skill.toLowerCase();
  if (skill === "reading" || skill === "listening") {
    return `/tests/${skill}/${attempt.testId}/review/${attempt.id}`;
  }
  const writing = attempt.writingSubmissions[0];
  if (writing) return `/writing/submissions/${writing.id}`;
  const speaking = attempt.speakingSubmissions[0];
  if (speaking) return `/speaking/result/${speaking.id}`;
  return null;
}

function buildCriterionRows(attempt: Attempt): BreakdownRow[] {
  const rows: BreakdownRow[] = [];
  const writing = attempt.writingSubmissions.find(
    (submission) => submission.aiEvaluation?.criteria,
  );
  if (writing?.aiEvaluation) {
    const normalized = normalizeWritingEvaluation(
      writing.aiEvaluation.criteria,
      writing.writingTask.taskType,
      writing.aiEvaluation.overallBand,
    ).data;
    if (normalized) {
      rows.push(
        {
          group: "Writing",
          label:
            writing.writingTask.taskType === "TASK_1"
              ? "Task achievement"
              : "Task response",
          value:
            writing.writingTask.taskType === "TASK_1"
              ? normalized.taskAchievement
              : normalized.taskResponse,
        },
        {
          group: "Writing",
          label: "Coherence & cohesion",
          value: normalized.coherenceAndCohesion,
        },
        {
          group: "Writing",
          label: "Lexical resource",
          value: normalized.lexicalResource,
        },
        {
          group: "Writing",
          label: "Grammar range & accuracy",
          value: normalized.grammaticalRangeAndAccuracy,
        },
      );
    }
  }

  const speaking = attempt.speakingSubmissions.find(
    (submission) => submission.aiEvaluation?.criteria,
  );
  if (speaking?.aiEvaluation?.criteria) {
    const normalized = normalizeSpeakingEvaluation(
      speaking.aiEvaluation.criteria,
    );
    rows.push(
      {
        group: "Speaking",
        label: "Fluency & coherence",
        value: normalized.fluencyAndCoherence,
      },
      {
        group: "Speaking",
        label: "Lexical resource",
        value: normalized.lexicalResource,
      },
      {
        group: "Speaking",
        label: "Grammar range & accuracy",
        value: normalized.grammaticalRangeAndAccuracy,
      },
      {
        group: "Speaking",
        label: "Answer relevance",
        value: normalized.answerRelevance,
      },
      ...(normalized.pronunciationEstimate > 0
        ? [
            {
              group: "Speaking",
              label: "Pronunciation estimate",
              value: normalized.pronunciationEstimate,
            },
          ]
        : []),
    );
  }
  return rows.filter((row) => row.value != null);
}
