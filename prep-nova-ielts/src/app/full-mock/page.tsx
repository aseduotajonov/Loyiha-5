import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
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
          <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8 lg:p-10">
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                    <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
                    Full mock
                  </span>
                  <span className="rounded-full bg-[#a5b4fc]/20 px-3 py-1 text-xs font-semibold text-[#c7d2fe]">
                    {formatStatus(featured.status)}
                  </span>
                </div>
                <h2 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
                  {featured.title}
                </h2>
                {featured.description ? (
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
                    {featured.description}
                  </p>
                ) : null}
                <div className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-white/80">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
                    {featured.durationMinutes} minutes
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
                    <PrepNovaIcon name="all-tests" className="h-3.5 w-3.5" />
                    {featured.sectionCount ?? featured.journey?.length ?? 0}{" "}
                    sections
                  </span>
                  {featured.questionCount != null ? (
                    <span className="rounded-full bg-white/10 px-3 py-1.5">
                      {featured.questionCount} questions and tasks
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="grid gap-2 lg:justify-items-end">
                <Link
                  href={featured.href}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-6 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
                >
                  {featured.actionLabel}
                  <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                </Link>
                <p className="max-w-56 text-xs leading-5 text-white/60 lg:text-right">
                  {featured.status === "in-progress"
                    ? `${featured.progressPercent ?? 0}% saved. Your section and answers will be restored.`
                    : "The attempt begins only after you open the runner."}
                </p>
              </div>
            </div>

            <div className="mt-8 border-t border-white/10 pt-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <h3 className="text-sm font-bold text-white">
                  Your section journey
                </h3>
                <span className="text-xs font-medium text-white/55">
                  Answers save throughout the session
                </span>
              </div>
              {featured.journey?.length ? (
                <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  {featured.journey.map((section, index) => (
                    <li
                      key={`${section.skill}-${index}`}
                      className="relative rounded-2xl border border-white/12 bg-white/[0.07] p-4"
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white">
                          <PrepNovaSkillIcon
                            name={
                              section.skill.toLowerCase() as
                                | "listening"
                                | "reading"
                                | "writing"
                                | "speaking"
                            }
                            className="h-9 w-9"
                          />
                        </span>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/50">
                            Section {index + 1}
                          </p>
                          <h4 className="truncate text-sm font-bold text-white">
                            {section.skill}
                          </h4>
                        </div>
                      </div>
                      <p className="mt-3 text-xs text-white/65">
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
                <p className="mt-4 rounded-2xl bg-white/[0.07] p-4 text-sm text-white/70">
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
              className="glass-panel rounded-3xl border p-5 sm:p-6"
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
                <div className="mt-5 grid gap-2">
                  {recentAttempts.map((attempt) => (
                    <MockAttemptRow key={attempt.id} attempt={attempt} />
                  ))}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Your first saved or submitted full mock will appear here.
                </div>
              )}
            </section>
          </section>

          <section className="flex flex-col gap-3 rounded-3xl border border-dashed border-border px-5 py-4 text-xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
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
        <>
          <section className="pn-learner-hero rounded-[28px] p-6 sm:p-10 lg:p-12">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
              Full mock · coming soon
            </p>
            <h2 className="mt-5 max-w-2xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              No full mock is{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                published yet
              </span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/70 sm:text-base">
              Your saved full mocks will appear here when an administrator
              publishes eligible content. Until then, practise each skill on its
              own.
            </p>
            <Link
              href="/tests"
              className="mt-8 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
            >
              Browse available tests
              <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
            </Link>
          </section>
          <section
            aria-label="Practise by skill"
            className="grid gap-4 sm:grid-cols-3"
          >
            {(
              [
                ["listening", "Listening", "/tests/listening"],
                ["reading", "Reading", "/tests/reading"],
                ["writing", "Writing", "/writing"],
              ] as const
            ).map(([icon, label, href]) => (
              <Link
                key={href}
                href={href}
                className="glass-card glass-card-interactive group flex items-center gap-4 rounded-3xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PrepNovaSkillIcon name={icon} className="h-12 w-12" />
                <span className="min-w-0 flex-1">
                  <span className="block font-bold group-hover:text-primary">
                    {label}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Practise this section on its own
                  </span>
                </span>
                <PrepNovaIcon
                  name="arrow-right"
                  className="h-4 w-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary"
                />
              </Link>
            ))}
          </section>
        </>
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
    <article className="grid gap-3 rounded-2xl border border-border/70 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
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
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary-subtle px-4 text-xs font-bold text-primary transition hover:brightness-95"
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
