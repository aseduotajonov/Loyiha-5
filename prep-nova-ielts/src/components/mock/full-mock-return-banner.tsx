import Link from "next/link";
import { cookies } from "next/headers";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import {
  FULL_MOCK_COOKIE,
  openFullMockPlan,
  getFullMockProgress,
} from "@/lib/full-mock-plan";

/**
 * Shown on a Listening, Reading or Writing result when that test is a step of
 * the learner's current full mock, so they can carry on to the next step.
 */
export async function FullMockReturnBanner({
  userId,
  itemId,
}: {
  userId: string;
  /** Test id for Listening/Reading, writing task id for Writing. */
  itemId: string;
}) {
  const plan = openFullMockPlan(
    (await cookies()).get(FULL_MOCK_COOKIE)?.value,
    userId,
  );
  if (!plan?.steps.some((step) => step.id === itemId)) return null;

  const progress = await getFullMockProgress(userId, plan);
  const next = progress.nextStage;
  const done = progress.stages.filter((stage) => stage.status === "done").length;

  return (
    <section
      className="flex flex-col gap-3 rounded-3xl border border-primary/25 bg-primary/5 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
      aria-label="Full mock progress"
    >
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
          <PrepNovaIcon name="full-mock" className="h-5 w-5" />
        </span>
        <div>
          <p className="text-sm font-bold text-foreground">
            Part of your full mock · {done}/{progress.stages.length} done
          </p>
          <p className="text-xs text-muted-foreground">
            {next ? `Next up: ${next.label}` : "Every section is finished. See your overall band."}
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
          href="/full-mock"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-border bg-card px-4 text-xs font-bold text-foreground transition hover:border-primary/40 hover:text-primary"
        >
          {next ? "Mock overview" : "See full mock result"}
        </Link>
      </div>
    </section>
  );
}
