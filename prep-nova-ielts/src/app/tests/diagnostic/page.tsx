import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAuth } from "@/lib/rbac";
import { getPublishedDiagnostics } from "@/lib/mock-tests";

export const dynamic = "force-dynamic";

export default async function DiagnosticPage() {
  const session = await requireAuth("/tests/diagnostic");
  const { tests, usage } = await getPublishedDiagnostics(session.user.id);
  const limitReached = usage.limit !== null && usage.used >= usage.limit;

  return (
    <StudentShell
      title="Focused Diagnostic"
      description="Take a short four-skill IELTS diagnostic and save a current-band estimate to your dashboard."
    >
      <section className="grid gap-6 lg:grid-cols-[1fr_0.65fr]">
        <div className="grid gap-5">
          {tests.length ? (
            tests.map((test, index) => {
              const latestResult = test.attempts[0]?.result;
              return (
                <Card key={test.id} className={index === 0 ? "action-spotlight" : undefined}>
                  <CardHeader>
                    <CardTitle>{test.title}</CardTitle>
                    <CardDescription>{test.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4">
                    <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
                      <span>{test.durationMinutes ?? 25} minutes</span>
                      <span>{test.sections.length} sections</span>
                      {latestResult ? (
                        <span>Latest band {latestResult.bandScore?.toFixed(1)}</span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {limitReached ? (
                        <Button asChild>
                          <Link href="/pricing?required=miniMocksMonthly">
                            <Lock className="h-4 w-4" aria-hidden="true" />
                            Monthly limit reached
                          </Link>
                        </Button>
                      ) : (
                        <Button asChild>
                          <Link href={`/tests/diagnostic/${test.id}`}>
                            Start diagnostic
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </Link>
                        </Button>
                      )}
                      {latestResult ? (
                        <Button asChild variant="outline">
                          <Link href={`/tests/diagnostic/${test.id}/result`}>
                            View latest result
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              );
            })
          ) : (
            <Card className="state-panel">
              <CardContent className="p-6 text-sm text-muted-foreground">
                No published diagnostic tests are available yet.
              </CardContent>
            </Card>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Free plan usage</CardTitle>
            <CardDescription>
              Diagnostic activities count separately from normal practice tests.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm text-muted-foreground">
            <p>
              Used this month: {usage.used}
              {usage.limit === null ? "" : `/${usage.limit}`}
            </p>
            {[
              "Short Listening and Reading checks",
              "Writing and Speaking estimated feedback",
              "Dashboard baseline update",
              "Upgrade path to full skills practice",
            ].map((item) => (
              <p key={item} className="flex gap-2">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{item}</span>
              </p>
            ))}
          </CardContent>
        </Card>
      </section>
    </StudentShell>
  );
}
