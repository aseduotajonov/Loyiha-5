import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BandSummary,
  DoneRow,
} from "@/components/mock/full-mock-sections";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand } from "@/lib/format";
import {
  fullMockHeadlineBand,
  fullMockOverviewHref,
  fullMockScopeLabel,
  listFullMockRuns,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Full mock result" };

export const dynamic = "force-dynamic";

/** One past full mock: its bands, every section and a review link for each part. */
export default async function FullMockRunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAuth("/full-mock");
  const { id } = await params;
  const runs = await listFullMockRuns(session.user.id);
  const run = runs.find((item) => item.id === id);
  if (!run?.progress) notFound();

  const progress = run.progress;
  const finishedTimes = progress.steps
    .map((step) => step.finishedAt?.getTime() ?? 0)
    .filter(Boolean);
  const when = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Tashkent",
  }).format(
    finishedTimes.length ? new Date(Math.max(...finishedTimes)) : run.since,
  );
  const label = fullMockScopeLabel(run.scope);
  const title = run.number != null ? `${label} #${run.number}` : label;
  const headline = fullMockHeadlineBand(run.scope, run.bands);
  const overview = fullMockOverviewHref(run.scope);
  const isOpen =
    run.until == null && progress.stages.some((stage) => stage.status !== "done");
  const done = progress.stages.filter((stage) => stage.status === "done");
  const missing = progress.stages.filter((stage) => stage.status !== "done");

  return (
    <StudentShell title={title} description={`${label} · ${when}`}>
      <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8 lg:p-10">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <PrepNovaIcon name="full-mock" className="h-3.5 w-3.5" />
              {title} · {when}
            </span>
            <h2 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl">
              {run.scope === "FULL"
                ? "Overall band"
                : `${run.scope === "LISTENING" ? "Listening" : "Reading"} band`}{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                {headline != null ? formatBand(headline) : "pending"}
              </span>
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-white/70">
              {headline != null
                ? run.scope === "FULL"
                  ? "Listening, Reading and Writing from this mock, combined."
                  : "All parts of this mock, scored as one 40-question test."
                : missing.length
                  ? `${missing.map((stage) => stage.label).join(", ")} ${
                      missing.length > 1 ? "were" : "was"
                    } not finished, so this mock has no ${
                      run.scope === "FULL" ? "overall " : ""
                    }band.`
                  : "The overall band appears once both Writing tasks are scored."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            {isOpen ? (
              <Link
                href={overview}
                className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-surface px-6 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
              >
                Continue this mock
                <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
              </Link>
            ) : null}
            <Link
              href={overview}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              All mocks
            </Link>
          </div>
        </div>
      </section>

      <BandSummary progress={progress} />

      <section
        className="glass-panel rounded-3xl border p-5 sm:p-6"
        aria-labelledby="mock-sections-title"
      >
        <h2 id="mock-sections-title" className="text-lg font-bold">
          Sections
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Review your answers part by part, or read the Writing feedback.
        </p>
        {done.length ? (
          <ul className="mt-4 divide-y divide-border/60">
            {done.map((stage) => (
              <DoneRow key={stage.key} stage={stage} />
            ))}
          </ul>
        ) : null}
        {missing.length ? (
          <ul className="mt-4 grid gap-2">
            {missing.map((stage) => (
              <li
                key={stage.key}
                className="flex items-center gap-3 rounded-2xl border border-dashed border-border px-4 py-3"
              >
                <PrepNovaSkillIcon
                  name={
                    stage.skill.toLowerCase() as
                      | "listening"
                      | "reading"
                      | "writing"
                  }
                  className="h-8 w-8 shrink-0"
                />
                <span className="min-w-0 flex-1 text-sm font-bold">
                  {stage.label}
                </span>
                <span className="text-xs font-semibold text-muted-foreground">
                  {stage.status === "in-progress"
                    ? "Started, not submitted"
                    : "Not started"}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
    </StudentShell>
  );
}
