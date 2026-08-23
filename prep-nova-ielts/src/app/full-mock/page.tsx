import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { MockReadinessChecks } from "@/components/mock/mock-readiness-checks";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand, formatDate } from "@/lib/format";
import {
  getLearnerLibrary,
  type LearnerLibraryItem,
} from "@/lib/learner-library";
import { getRecentFullMockAttempts } from "@/lib/mock-tests";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function FullMockIndexPage() {
  const session = await requireAuth("/full-mock");
  const [data, recentAttempts] = await Promise.all([
    getLearnerLibrary(session.user.id, "mock"),
    getRecentFullMockAttempts(session.user.id),
  ]);
  const mocks = data.items.filter((item) => item.kind === "full-mock");
  const featured =
    mocks.find((item) => item.status === "in-progress") ??
    mocks.find((item) => item.status === "not-started") ??
    mocks[0] ??
    null;

  return (
    <StudentShell
      title="Full Mock"
      description="Prepare for one saved, timed journey through every published section in this full-skills practice."
    >
      {featured ? (
        <>
          <section className="action-spotlight glass-panel relative overflow-hidden rounded-[24px] border p-5 sm:p-7">
            <div className="relative z-10 grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center">
              <div
                className="grid h-24 w-24 shrink-0 place-items-center rounded-full p-[7px]"
                style={{
                  background:
                    "conic-gradient(#3b82f6 0 25%, #20a66a 25% 50%, #7c5cfc 50% 75%, #f28c45 75% 100%)",
                }}
                aria-hidden="true"
              >
                <span className="grid h-full w-full place-items-center rounded-full border-4 border-white bg-white/95 text-primary shadow-sm">
                  <PrepNovaIcon name="full-mock" className="h-8 w-8" />
                </span>
              </div>

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
                    Full mock readiness
                  </p>
                  <span className="rounded-full border border-primary/15 bg-white/75 px-2.5 py-1 text-[10px] font-bold text-primary">
                    {formatStatus(featured.status)}
                  </span>
                </div>
                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {featured.title}
                </h2>
                {featured.description ? (
                  <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
                    {featured.description}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs font-semibold text-muted-foreground">
                  <span className="inline-flex items-center gap-2">
                    <PrepNovaIcon
                      name="timer"
                      className="h-4 w-4 text-primary"
                    />
                    {featured.durationMinutes} minutes
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <PrepNovaIcon
                      name="all-tests"
                      className="h-4 w-4 text-primary"
                    />
                    {featured.sectionCount ?? featured.journey?.length ?? 0}{" "}
                    published sections
                  </span>
                  {featured.questionCount != null ? (
                    <span>{featured.questionCount} questions and tasks</span>
                  ) : null}
                </div>
              </div>

              <div className="grid gap-2 lg:justify-items-end">
                <Link
                  href={featured.href}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-sm transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {featured.actionLabel}
                  <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                </Link>
                <p className="max-w-52 text-xs leading-5 text-muted-foreground lg:text-right">
                  {featured.status === "in-progress"
                    ? `${featured.progressPercent ?? 0}% saved. Your section and answers will be restored.`
                    : "The attempt begins only after you open the runner."}
                </p>
              </div>
            </div>

            <div className="relative z-10 mt-6 border-t border-border/75 pt-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold">
                    Published section journey
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Order, timing and item counts come from this mock.
                  </p>
                </div>
                <span className="text-xs font-semibold text-muted-foreground">
                  Answers save throughout the session
                </span>
              </div>
              {featured.journey?.length ? (
                <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {featured.journey.map((section, index) => (
                    <li
                      key={`${section.skill}-${index}`}
                      className="rounded-2xl border border-white/80 bg-white/80 p-3.5 shadow-sm"
                    >
                      <div className="flex items-center gap-3">
                        <PrepNovaSkillIcon
                          name={
                            section.skill.toLowerCase() as
                              "listening" | "reading" | "writing" | "speaking"
                          }
                          className="h-10 w-10"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                            Section {index + 1}
                          </p>
                          <h4 className="truncate text-sm font-bold">
                            {section.skill}
                          </h4>
                        </div>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">
                        {section.durationMinutes != null
                          ? `${section.durationMinutes} min`
                          : "Session timing"}
                        {section.questionCount
                          ? ` · ${section.questionCount} items`
                          : ""}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-4 rounded-xl bg-white/70 p-4 text-sm text-muted-foreground">
                  No published section details are available for this mock.
                </p>
              )}
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-2">
            <MockReadinessChecks
              durationMinutes={featured.durationMinutes}
              requiresAudio={Boolean(
                featured.journey?.some(
                  (section) => section.skill === "Listening",
                ),
              )}
              requiresMicrophone={Boolean(
                featured.journey?.some(
                  (section) => section.skill === "Speaking",
                ),
              )}
            />

            <section
              className="glass-panel rounded-[22px] border p-5 sm:p-6"
              aria-labelledby="recent-mock-title"
            >
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">
                    Your history
                  </p>
                  <h2 id="recent-mock-title" className="mt-2 text-lg font-bold">
                    Recent mock attempts
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Resume saved work or review a completed result.
                  </p>
                </div>
                <span className="text-xs font-semibold text-muted-foreground">
                  {recentAttempts.length} shown
                </span>
              </div>

              {recentAttempts.length ? (
                <div className="mt-4 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white/80">
                  {recentAttempts.map((attempt) => (
                    <MockAttemptRow key={attempt.id} attempt={attempt} />
                  ))}
                </div>
              ) : (
                <div className="mt-4 rounded-2xl border border-dashed border-border bg-white/60 p-5 text-sm text-muted-foreground">
                  Your first saved or submitted full mock will appear here.
                </div>
              )}
            </section>
          </section>

          <section className="glass-panel flex flex-col gap-3 rounded-[18px] border px-5 py-4 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              Move through sections in their published order. If you leave, wait
              for the runner’s saved status before closing the tab.
            </p>
            <p className="shrink-0 font-semibold text-foreground">
              PrepNova scores are preparation estimates, not official IELTS
              results.
            </p>
          </section>
        </>
      ) : (
        <section className="state-panel grid justify-items-center rounded-[24px] border p-8 text-center sm:p-12">
          <PrepNovaStateIllustration name="empty-tests" className="h-48 w-48" />
          <h2 className="mt-5 text-xl font-bold">
            No full mock is published yet
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            Your saved full mocks will appear here when an administrator
            publishes eligible content.
          </p>
          <Link
            href="/tests"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-primary px-5 text-sm font-bold text-white"
          >
            Browse available tests
          </Link>
        </section>
      )}
    </StudentShell>
  );
}

type RecentFullMockAttempt = Awaited<
  ReturnType<typeof getRecentFullMockAttempts>
>[number];

function MockAttemptRow({ attempt }: { attempt: RecentFullMockAttempt }) {
  const completed = Boolean(attempt.result) || attempt.status === "SCORED";
  const inProgress = attempt.status === "IN_PROGRESS";
  const href = completed
    ? `/full-mock/${attempt.testId}/result?attemptId=${encodeURIComponent(attempt.id)}`
    : inProgress || attempt.status === "ABANDONED"
      ? `/full-mock/${attempt.testId}`
      : null;
  const action = completed
    ? "Review result"
    : inProgress
      ? "Resume"
      : attempt.status === "ABANDONED"
        ? "Start again"
        : null;

  return (
    <article className="grid gap-3 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate text-sm font-bold">{attempt.test.title}</h3>
          <span className="rounded-full bg-muted px-2 py-1 text-[10px] font-bold text-muted-foreground">
            {formatAttemptStatus(attempt.status)}
          </span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {formatDate(
            attempt.completedAt ?? attempt.updatedAt ?? attempt.startedAt,
          )}
          {attempt.test.durationMinutes
            ? ` · ${attempt.test.durationMinutes} min`
            : ""}
          {attempt.result?.bandScore != null
            ? ` · Band ${formatBand(attempt.result.bandScore)}`
            : ""}
        </p>
      </div>
      {href && action ? (
        <Link
          href={href}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-border bg-white px-3 text-xs font-bold text-primary transition hover:border-primary/35"
        >
          {action}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      ) : (
        <span className="text-xs font-semibold text-muted-foreground">
          Result processing
        </span>
      )}
    </article>
  );
}

function formatStatus(status: LearnerLibraryItem["status"]) {
  return status
    .replace("-", " ")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function formatAttemptStatus(status: RecentFullMockAttempt["status"]) {
  return status
    .toLowerCase()
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
