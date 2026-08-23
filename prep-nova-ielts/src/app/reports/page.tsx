import { Download, FileChartColumnIncreasing } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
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
      action={
        <Button asChild>
          <a href="/api/reports/progress">
            <Download className="h-4 w-4" aria-hidden="true" />
            Download CSV
          </a>
        </Button>
      }
    >
      <section className="glass-panel grid overflow-hidden rounded-[22px] border sm:grid-cols-2 lg:grid-cols-4">
        <ReportMetric label="Average band" value={formatBand(report.summary.averageBand)} />
        <ReportMetric label="Scored tests" value={String(report.summary.scoredTests)} />
        <ReportMetric label="AI evaluations" value={String(report.summary.aiEvaluationCount)} />
        <ReportMetric label="Open mistakes" value={String(report.summary.openMistakes)} />
      </section>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileChartColumnIncreasing className="h-5 w-5 text-primary" aria-hidden="true" />
            Recent scored tests
          </CardTitle>
          <CardDescription>
            The downloadable report includes up to 50 recent results.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {report.attempts.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 font-medium">Test</th>
                    <th className="px-3 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Raw</th>
                    <th className="px-3 py-3 font-medium">Band</th>
                  </tr>
                </thead>
                <tbody>
                  {report.attempts.map((attempt) => (
                    <tr key={attempt.id} className="border-b border-border/70 last:border-0">
                      <td className="px-3 py-3 font-medium text-foreground">{attempt.test}</td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(attempt.submittedAt)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{attempt.rawScore ?? "-"}</td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatBand(attempt.bandScore)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="state-panel rounded-2xl p-6 text-sm text-muted-foreground">
              Complete a scored Listening or Reading test to add results to this report.
            </div>
          )}
        </CardContent>
      </Card>
    </StudentShell>
  );
}

function ReportMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-border/55 p-5 last:border-b-0 sm:[&:nth-child(odd)]:border-r lg:border-b-0 lg:border-r lg:last:border-r-0 lg:[&:nth-child(odd)]:border-r">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
    </div>
  );
}
