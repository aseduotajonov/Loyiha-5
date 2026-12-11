import type { Metadata } from "next";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock3, Gauge, Layers, Lock, Target } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";
import { getPublishedDiagnostics } from "@/lib/mock-tests";

export const metadata: Metadata = { title: "Diagnostic test" };

export const dynamic = "force-dynamic";

export default async function DiagnosticPage() {
  const session = await requireAuth("/tests/diagnostic");
  const { tests, usage } = await getPublishedDiagnostics(session.user.id);
  const limitReached = usage.limit !== null && usage.used >= usage.limit;
  const [featured, ...others] = tests;
  const featuredResult = featured?.attempts[0]?.result;
  const usagePercent =
    usage.limit && usage.limit > 0 ? Math.min(100, Math.round((usage.used / usage.limit) * 100)) : 0;

  const includes = [
    "Short Listening and Reading checks",
    SPEAKING_ENABLED ? "Writing and Speaking estimated feedback" : "Writing estimated feedback",
    "Dashboard baseline update",
    "Upgrade path to full skills practice",
  ];

  return (
    <StudentShell
      title="Focused Diagnostic"
      description="Take a short IELTS diagnostic and save a current-band estimate to your dashboard."
    >
      {featured ? (
        <section className="pn-learner-hero pn-tone-sky rounded-[28px] p-6 sm:p-8">
          <div className="relative grid gap-8 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                <Gauge className="h-3.5 w-3.5" aria-hidden="true" />
                Band check
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Find your{" "}
                <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                  starting band
                </span>
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70">
                {featured.description || featured.title}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {limitReached ? (
                  <Link
                    href="/pricing?required=miniMocksMonthly"
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Monthly limit reached
                  </Link>
                ) : (
                  <Link
                    href={`/tests/diagnostic/${featured.id}`}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
                  >
                    Start diagnostic
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                )}
                {featuredResult ? (
                  <Link
                    href={`/tests/diagnostic/${featured.id}/result`}
                    className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10"
                  >
                    View latest result
                  </Link>
                ) : null}
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-3">
              <HeroStat
                icon={<Clock3 className="h-4 w-4" aria-hidden="true" />}
                label="Minutes"
                value={String(featured.durationMinutes ?? 25)}
              />
              <HeroStat
                icon={<Layers className="h-4 w-4" aria-hidden="true" />}
                label="Sections"
                value={String(featured.sections.length)}
              />
              <HeroStat
                icon={<Target className="h-4 w-4" aria-hidden="true" />}
                label="Latest band"
                value={featuredResult?.bandScore != null ? featuredResult.bandScore.toFixed(1) : "—"}
              />
            </dl>
          </div>
        </section>
      ) : (
        <section className="pn-learner-hero pn-tone-sky rounded-[28px] p-8 text-center">
          <div className="relative mx-auto max-w-md">
            <Gauge className="mx-auto h-10 w-10 text-white/80" aria-hidden="true" />
            <h2 className="mt-4 text-2xl font-bold text-white">No diagnostic yet</h2>
            <p className="mt-2 text-sm text-white/70">
              No published diagnostic tests are available yet. Check back soon.
            </p>
          </div>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-[1fr_0.7fr]">
        <div className="grid content-start gap-4">
          {others.length ? (
            <>
              <h3 className="text-lg font-bold text-foreground">More diagnostics</h3>
              {others.map((test) => {
                const latestResult = test.attempts[0]?.result;
                return (
                  <article
                    key={test.id}
                    className="glass-card-interactive grid gap-4 rounded-3xl border p-5 sm:grid-cols-[1fr_auto] sm:items-center"
                  >
                    <div>
                      <h4 className="font-bold text-foreground">{test.title}</h4>
                      {test.description ? (
                        <p className="mt-1 text-sm text-muted-foreground">{test.description}</p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold text-muted-foreground">
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          {test.durationMinutes ?? 25} min
                        </span>
                        <span className="rounded-full bg-muted px-2.5 py-1">
                          {test.sections.length} sections
                        </span>
                        {latestResult?.bandScore != null ? (
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-primary">
                            Band {latestResult.bandScore.toFixed(1)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {latestResult ? (
                        <Link
                          href={`/tests/diagnostic/${test.id}/result`}
                          className="inline-flex min-h-10 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground hover:bg-muted"
                        >
                          Result
                        </Link>
                      ) : null}
                      <Link
                        href={limitReached ? "/pricing?required=miniMocksMonthly" : `/tests/diagnostic/${test.id}`}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-gradient-to-r from-primary to-[#6366f1] px-4 text-sm font-bold text-white"
                      >
                        {limitReached ? <Lock className="h-4 w-4" aria-hidden="true" /> : null}
                        {limitReached ? "Limit reached" : "Start"}
                        {limitReached ? null : <ArrowRight className="h-4 w-4" aria-hidden="true" />}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </>
          ) : (
            <div className="surface-card rounded-3xl border p-6">
              <h3 className="text-lg font-bold text-foreground">How the diagnostic works</h3>
              <ol className="mt-4 grid gap-3">
                {[
                  "Answer short tasks from each skill in one sitting.",
                  "We score objective answers and estimate your writing band.",
                  "Your baseline band appears on the dashboard and shapes practice.",
                ].map((step, index) => (
                  <li key={step} className="flex items-start gap-3 rounded-2xl bg-muted/40 p-3 text-sm text-foreground">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#7c3aed] text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <span className="pt-1">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <aside className="surface-card grid content-start gap-4 rounded-3xl border p-6">
          <div>
            <h3 className="text-lg font-bold text-foreground">Monthly usage</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Diagnostics count separately from normal practice tests.
            </p>
          </div>
          <div>
            <div className="flex items-baseline justify-between text-sm">
              <span className="text-muted-foreground">Used this month</span>
              <span className="font-bold tabular-nums text-foreground">
                {usage.used}
                {usage.limit === null ? "" : ` / ${usage.limit}`}
              </span>
            </div>
            {usage.limit !== null ? (
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full rounded-full ${
                    limitReached ? "bg-amber-500" : "bg-gradient-to-r from-primary to-[#7c3aed]"
                  }`}
                  style={{ width: `${usagePercent}%` }}
                />
              </div>
            ) : (
              <p className="mt-2 text-xs font-semibold text-primary">Unlimited on your plan</p>
            )}
          </div>
          <ul className="grid gap-2.5 border-t border-border pt-4">
            {includes.map((item) => (
              <li key={item} className="flex gap-2 text-sm text-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </aside>
      </section>
    </StudentShell>
  );
}

function HeroStat({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] p-4">
      <dt className="mt-1 text-xs font-medium text-white/60">{label}</dt>
      <dd className="flex items-center gap-1.5 text-2xl font-bold tabular-nums text-white">
        <span className="text-white/60">{icon}</span>
        {value}
      </dd>
    </div>
  );
}
