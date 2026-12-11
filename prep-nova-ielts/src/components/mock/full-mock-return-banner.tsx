import Link from "next/link";
import { cookies } from "next/headers";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import {
  DIAGNOSTIC_PATHS,
  diagnosticRunPlan,
  getDiagnosticProgress,
  getOpenDiagnosticRun,
} from "@/lib/diagnostic-plan";
import {
  FULL_MOCK_SCOPES,
  fullMockCookieName,
  fullMockOverviewHref,
  fullMockScopeLabel,
  openFullMockPlan,
  getFullMockProgress,
} from "@/lib/full-mock-plan";

type Stage = { label: string; href: string; status: string };

/**
 * Shown on a Listening, Reading or Writing result when that test is a step of
 * the learner's current full mock or diagnostic, so they can carry on to the
 * next step.
 */
export async function FullMockReturnBanner({
  userId,
  itemId,
}: {
  userId: string;
  /** Test id for Listening/Reading, writing task id for Writing. */
  itemId: string;
}) {
  const store = await cookies();
  for (const scope of FULL_MOCK_SCOPES) {
    const plan = openFullMockPlan(
      store.get(fullMockCookieName(scope))?.value,
      userId,
    );
    if (!plan?.steps.some((step) => step.id === itemId)) continue;
    const progress = await getFullMockProgress(userId, plan);
    const kind = fullMockScopeLabel(scope).toLowerCase();
    return (
      <ReturnBanner
        kind={kind}
        overviewHref={fullMockOverviewHref(scope)}
        finishedText={
          scope === "FULL"
            ? "Every section is finished. See your overall band."
            : "Every part is finished. See your band."
        }
        finishedLabel={`See ${kind} result`}
        stages={progress.stages}
        next={progress.nextStage}
      />
    );
  }

  const run = await getOpenDiagnosticRun(userId);
  if (run && diagnosticRunPlan(run).steps.some((step) => step.id === itemId)) {
    const progress = await getDiagnosticProgress(userId, run);
    return (
      <ReturnBanner
        kind="diagnostic"
        overviewHref={DIAGNOSTIC_PATHS.overview}
        finishedText="Every section is finished. See your estimated band."
        finishedLabel="See diagnostic result"
        stages={progress.stages}
        next={progress.nextStage}
      />
    );
  }

  return null;
}

function ReturnBanner({
  kind,
  overviewHref,
  finishedText,
  finishedLabel,
  stages,
  next,
}: {
  kind: string;
  overviewHref: string;
  finishedText: string;
  finishedLabel: string;
  stages: Stage[];
  next: Stage | null;
}) {
  const done = stages.filter((stage) => stage.status === "done").length;

  return (
    <section
      className="flex flex-col gap-3 rounded-3xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      aria-label={`${kind} progress`}
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <PrepNovaIcon name="full-mock" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-foreground">
            Part of your {kind} · {done}/{stages.length} done
          </p>
          <p className="text-xs text-muted-foreground">
            {next ? `Next up: ${next.label}` : finishedText}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {next ? (
          <Link
            href={next.href}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition hover:brightness-110"
          >
            Continue: {next.label}
            <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        ) : null}
        <Link
          href={overviewHref}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground transition hover:border-primary/40 hover:text-primary"
        >
          {next ? `${kind[0].toUpperCase()}${kind.slice(1)} overview` : finishedLabel}
        </Link>
      </div>
    </section>
  );
}
