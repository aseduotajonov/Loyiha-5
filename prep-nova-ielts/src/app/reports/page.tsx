import { BookMarked, Download, FileChartColumnIncreasing, Sparkles, Target, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { StudentShell } from "@/components/student/student-shell";
import { formatBand, formatDate } from "@/lib/format";
import { requirePlanEntitlement } from "@/lib/rbac";
import { getProgressReport } from "@/lib/reports";

export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const { session } = await requirePlanEntitlement("downloadableReports");
  const report = await getProgressReport(session.user.id);

  return (
    <StudentShell
      title="Progress Reports"
      description="Premium reports combine scored tests, AI feedback, mistakes, and vocabulary activity."
    >
      <section className="pn-learner-hero pn-tone-teal rounded-[28px] p-6 sm:p-8">
        <div className="relative grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <FileChartColumnIncreasing className="h-3.5 w-3.5" aria-hidden="true" />
              Premium report
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Your progress,{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                in one file
              </span>
            </h2>
            <p className="mt-3 max-w-md text-sm leading-6 text-white/70">
              Download up to 50 recent results to share with a teacher or keep for your records.
            </p>
            <a
              href="/api/reports/progress"
              className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download CSV
            </a>
          </div>
          <dl className="grid grid-cols-2 gap-3">
            <ReportMetric
              icon={<Target className="h-4 w-4" aria-hidden="true" />}
              label="Average band"
              value={formatBand(report.summary.averageBand)}
            />
            <ReportMetric
              icon={<FileChartColumnIncreasing className="h-4 w-4" aria-hidden="true" />}
              label="Scored tests"
              value={String(report.summary.scoredTests)}
            />
            <ReportMetric
              icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
              label="AI evaluations"
              value={String(report.summary.aiEvaluationCount)}
            />
            <ReportMetric
              icon={<TriangleAlert className="h-4 w-4" aria-hidden="true" />}
              label="Open mistakes"
              value={String(report.summary.openMistakes)}
            />
          </dl>
        </div>
      </section>

      <section className="surface-card rounded-3xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-foreground">Recent scored tests</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              The downloadable report includes up to 50 recent results.
            </p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
            {report.attempts.length} results
          </span>
        </div>

        {report.attempts.length ? (
          <ul className="mt-5 grid gap-2.5">
            {report.attempts.map((attempt) => (
              <li
                key={attempt.id}
                className="grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-2xl border border-border/70 bg-muted/30 px-4 py-3"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#7c3aed] text-white">
                  <BookMarked className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground">{attempt.test}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(attempt.submittedAt)} · Raw {attempt.rawScore ?? "-"}
                  </p>
                </div>
                <span className="rounded-xl bg-primary/10 px-3 py-1.5 text-sm font-bold tabular-nums text-primary">
                  {formatBand(attempt.bandScore)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-5 rounded-2xl border border-dashed border-border bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            Complete a scored Listening or Reading test to add results to this report.
          </div>
        )}
      </section>
    </StudentShell>
  );
}

function ReportMetric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] p-4">
      <dt className="mt-1 text-xs font-medium text-white/60">{label}</dt>
      <dd className="flex items-center gap-2 text-2xl font-bold tabular-nums text-white">
        <span className="text-white/60">{icon}</span>
        {value}
      </dd>
    </div>
  );
}
