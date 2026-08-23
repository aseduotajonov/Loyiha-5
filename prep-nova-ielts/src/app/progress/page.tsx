import Link from "next/link";
import { DashboardBandChart } from "@/components/student/dashboard-band-chart";
import { ResultAttemptSelector } from "@/components/student/result-attempt-selector";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { getDashboardData } from "@/lib/dashboard";
import { formatBand, formatDate } from "@/lib/format";
import { requirePlanEntitlement } from "@/lib/rbac";
import { normalizeSpeakingEvaluation } from "@/lib/speaking";
import { getStudentProgress } from "@/lib/student-dashboard";
import { normalizeWritingEvaluation } from "@/lib/writing-evaluation";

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
  searchParams: Promise<{ skill?: string; attempt?: string }>;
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
  const scoredAttempts = data.attempts.filter((attempt) => attempt.result);
  const selected =
    scoredAttempts.find((attempt) => attempt.id === params.attempt) ??
    scoredAttempts[0] ??
    null;
  const attempts =
    tab === "overview"
      ? data.attempts
      : data.attempts.filter((attempt) => attemptMatchesSkill(attempt, tab));
  const evidence = selected?.result
    ? buildEvidenceInsights(selected, scoredAttempts)
    : [];
  const criterionRows = selected ? buildCriterionRows(selected) : [];
  const selectedReviewHref = selected ? reviewHref(selected) : null;

  return (
    <StudentShell
      title="Results"
      description="Understand the evidence behind each saved result, then choose the next useful action."
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        {scoredAttempts.length ? (
          <ResultAttemptSelector
            key={selected?.id ?? "no-result"}
            selectedId={selected?.id ?? null}
            attempts={scoredAttempts.map((attempt) => ({
              id: attempt.id,
              label: `${attempt.test.title} · ${formatDate(attempt.completedAt ?? attempt.startedAt)}`,
            }))}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            No scored attempt is available to select yet.
          </p>
        )}

        {access.entitlements.downloadableReports ? (
          <a
            href="/api/reports/progress"
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-lg border border-border bg-white px-4 text-xs font-bold text-primary"
          >
            <PrepNovaIcon name="download" className="h-4 w-4" />
            Download report
          </a>
        ) : null}
      </div>

      {selected?.result ? (
        <>
          <section className="grid gap-5 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
            <article className="action-spotlight glass-panel rounded-[24px] border p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Selected attempt
                  </p>
                  <h2 className="mt-2 text-xl font-bold">
                    {selected.test.title}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {formatDate(selected.completedAt ?? selected.startedAt)} ·{" "}
                    {formatStatus(selected.status)}
                  </p>
                </div>
                {selectedReviewHref ? (
                  <Link
                    href={selectedReviewHref}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-xs font-bold text-white"
                  >
                    Review answers
                    <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                  </Link>
                ) : (
                  <span className="rounded-lg border border-border bg-white/75 px-3 py-2 text-xs font-semibold text-muted-foreground">
                    Detailed review unavailable
                  </span>
                )}
              </div>

              <div className="mt-6 grid gap-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
                <div className="grid justify-items-center gap-2">
                  <OverallBandRing value={selected.result.bandScore} />
                  <div className="text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Target band
                    </p>
                    <p className="mt-1 text-base font-bold">
                      {formatBand(dashboard.user.targetBand)}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <SelectedSkillSummary
                    name="listening"
                    value={selected.result.listeningScore}
                  />
                  <SelectedSkillSummary
                    name="reading"
                    value={selected.result.readingScore}
                  />
                  <SelectedSkillSummary
                    name="writing"
                    value={selected.result.writingScore}
                  />
                  <SelectedSkillSummary
                    name="speaking"
                    value={selected.result.speakingScore}
                  />
                </div>
              </div>

              <p className="mt-5 rounded-xl border border-primary/10 bg-information-subtle p-3 text-xs leading-5 text-muted-foreground">
                PrepNova band scores are preparation estimates based only on
                saved evidence from this attempt. They are not official IELTS
                results.
              </p>
            </article>

            <article className="glass-panel rounded-[22px] border p-5 sm:p-6">
              <DashboardBandChart
                series={dashboard.trends}
                targetBand={dashboard.user.targetBand}
                variant="compact"
              />
            </article>
          </section>

          <section className="grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <article className="glass-panel rounded-[22px] border p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
                  <PrepNovaIcon name="results" className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                    Evidence
                  </p>
                  <h2 className="mt-1 text-lg font-bold">What changed</h2>
                </div>
              </div>
              {evidence.length ? (
                <ul className="mt-5 grid gap-3">
                  {evidence.map((item) => (
                    <li
                      key={item}
                      className="flex gap-3 rounded-xl border border-border/70 bg-white/75 p-3 text-sm leading-6 text-muted-foreground"
                    >
                      <PrepNovaIcon
                        name="check"
                        className="mt-1 h-4 w-4 shrink-0 text-success"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-5 rounded-xl bg-muted/45 p-4 text-sm leading-6 text-muted-foreground">
                  There is not enough comparable evidence yet to describe a
                  reliable change. Complete another comparable activity to
                  establish one.
                </p>
              )}
            </article>

            <article className="glass-panel rounded-[22px] border p-5 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                    Breakdown
                  </p>
                  <h2 className="mt-1 text-lg font-bold">
                    {criterionRows.length
                      ? "Criterion evidence"
                      : "Skill evidence"}
                  </h2>
                </div>
                <span className="text-xs text-muted-foreground">
                  {criterionRows.length
                    ? "Saved evaluation criteria"
                    : "No criterion record for this attempt"}
                </span>
              </div>
              <div className="mt-4 overflow-hidden rounded-2xl border border-border bg-white/80">
                {(criterionRows.length
                  ? criterionRows
                  : buildSkillRows(selected.result)
                ).map((row) => (
                  <div
                    key={`${row.group}-${row.label}`}
                    className="grid gap-2 border-b border-border/70 px-4 py-3 last:border-0 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      {row.group}
                    </span>
                    <span className="text-sm font-semibold">{row.label}</span>
                    <span className="text-sm font-bold text-primary">
                      {formatBand(row.value)}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section className="action-spotlight glass-panel grid gap-4 rounded-[22px] border p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-6">
            <span className="relative z-10 grid h-12 w-12 place-items-center rounded-2xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="target" className="h-6 w-6" />
            </span>
            <div className="relative z-10">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                Recommended next step
              </p>
              <h2 className="mt-1 text-lg font-bold">
                {dashboard.recommendation.title}
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                {dashboard.recommendation.reason}
              </p>
            </div>
            <Link
              href={dashboard.recommendation.targetRoute}
              prefetch={false}
              className="relative z-10 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-white"
            >
              {dashboard.recommendation.actionLabel}
              <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
            </Link>
          </section>
        </>
      ) : (
        <section className="state-panel grid justify-items-center rounded-[24px] border p-8 text-center sm:p-12">
          <PrepNovaStateIllustration
            name="empty-results"
            className="h-48 w-48"
          />
          <h2 className="mt-5 text-xl font-bold">No scored result yet</h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            Complete a published scored activity to establish your first
            comparable result.
          </p>
          <Link
            href="/tests"
            prefetch={false}
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white"
          >
            Browse tests
          </Link>
        </section>
      )}

      <section
        className="glass-panel rounded-[22px] border p-5 sm:p-6"
        aria-labelledby="result-history-title"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 id="result-history-title" className="text-lg font-bold">
              Attempt history
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Only saved attempts and result records are shown.
            </p>
          </div>
          <nav
            className="flex gap-1 overflow-x-auto"
            aria-label="Result history skill"
          >
            {tabs.map((item) => (
              <Link
                key={item}
                prefetch={false}
                href={
                  item === "overview" ? "/progress" : `/progress?skill=${item}`
                }
                aria-current={tab === item ? "page" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center rounded-lg px-3 text-xs font-bold capitalize ${
                  tab === item
                    ? "bg-primary text-white"
                    : "border border-border bg-white/75 text-muted-foreground hover:text-foreground"
                }`}
              >
                {item}
              </Link>
            ))}
          </nav>
        </div>
        {attempts.length ? (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-border text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 font-semibold">Activity</th>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Raw</th>
                  <th className="px-3 py-3 font-semibold">Band</th>
                  <th className="px-3 py-3">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {attempts.slice(0, 30).map((attempt) => (
                  <tr
                    key={attempt.id}
                    className="border-b border-border/70 last:border-0"
                  >
                    <td className="px-3 py-3 font-bold text-foreground">
                      {attempt.test.title}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {formatDate(attempt.completedAt ?? attempt.startedAt)}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded bg-muted px-2 py-1 font-semibold text-muted-foreground">
                        {formatStatus(attempt.status)}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {attempt.result?.totalScore ?? "—"}
                    </td>
                    <td className="px-3 py-3 font-bold">
                      {formatBand(scoreForTab(attempt.result, tab))}
                    </td>
                    <td className="px-3 py-3 text-right">
                      {attempt.result && reviewHref(attempt) ? (
                        <Link
                          href={reviewHref(attempt) as string}
                          prefetch={false}
                          className="font-bold text-primary hover:underline"
                        >
                          Review
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">
                          Unavailable
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-muted/50 p-5 text-sm text-muted-foreground">
            No saved attempts in this view.
          </p>
        )}
      </section>
    </StudentShell>
  );
}

function OverallBandRing({ value }: { value: number | null }) {
  const progress =
    value == null ? 0 : Math.min(Math.max((value / 9) * 100, 0), 100);
  return (
    <div
      className="grid h-32 w-32 place-items-center rounded-full p-[8px]"
      style={{
        background: `conic-gradient(#3b82f6 ${progress}%, rgba(59,130,246,.13) ${progress}% 100%)`,
      }}
      aria-label={
        value == null
          ? "Overall band not set"
          : `Overall band ${value.toFixed(1)} out of 9`
      }
    >
      <div className="grid h-full w-full place-items-center rounded-full border border-white bg-white/95 text-center shadow-sm">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            Overall
          </p>
          <p className="mt-1 text-4xl font-bold tracking-tight">
            {formatBand(value)}
          </p>
        </div>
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
    <div className="rounded-xl border border-white/80 bg-white/80 p-3">
      <div className="flex items-center justify-between gap-2">
        <PrepNovaSkillIcon name={name} className="h-8 w-8" />
        <p className="text-xl font-bold tracking-tight">{formatBand(value)}</p>
      </div>
      <p className="mt-2 text-xs font-bold capitalize">{name}</p>
    </div>
  );
}

type Attempt = Awaited<
  ReturnType<typeof getStudentProgress>
>["attempts"][number];
type Result = NonNullable<Attempt["result"]>;
type BreakdownRow = { group: string; label: string; value: number | null };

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

function buildEvidenceInsights(selected: Attempt, attempts: Attempt[]) {
  if (!selected.result) return [];
  const insights: string[] = [];
  const selectedIndex = attempts.findIndex(
    (attempt) => attempt.id === selected.id,
  );
  const previous = attempts
    .slice(Math.max(selectedIndex + 1, 0))
    .find(
      (attempt) =>
        attempt.test.type === selected.test.type &&
        attempt.result?.bandScore != null,
    );
  if (
    selected.result.bandScore != null &&
    previous?.result?.bandScore != null
  ) {
    const change = selected.result.bandScore - previous.result.bandScore;
    insights.push(
      change === 0
        ? `Overall band remained at ${selected.result.bandScore.toFixed(1)} compared with the previous comparable ${formatDate(previous.completedAt ?? previous.startedAt)} attempt.`
        : `Overall band ${change > 0 ? "increased" : "decreased"} by ${Math.abs(change).toFixed(1)} compared with the previous comparable ${formatDate(previous.completedAt ?? previous.startedAt)} attempt.`,
    );
  }
  if (selected.result.summary?.trim())
    insights.push(selected.result.summary.trim());
  if (selected.result.strongAreas[0])
    insights.push(`Strong evidence: ${selected.result.strongAreas[0]}`);
  if (selected.result.weakAreas[0])
    insights.push(`Needs attention: ${selected.result.weakAreas[0]}`);
  return [...new Set(insights)].slice(0, 3);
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

function buildSkillRows(result: Result): BreakdownRow[] {
  return [
    { group: "Skill", label: "Listening", value: result.listeningScore },
    { group: "Skill", label: "Reading", value: result.readingScore },
    { group: "Skill", label: "Writing", value: result.writingScore },
    { group: "Skill", label: "Speaking", value: result.speakingScore },
  ];
}

function formatStatus(value: string) {
  return value.toLowerCase().split("_").map(capitalize).join(" ");
}

function capitalize(value: string) {
  return `${value.charAt(0).toUpperCase()}${value.slice(1)}`;
}
