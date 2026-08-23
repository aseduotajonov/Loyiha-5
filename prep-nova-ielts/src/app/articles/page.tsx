import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaIllustration,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { requireAuth } from "@/lib/rbac";

export default async function ArticlesPage() {
  await requireAuth("/articles");

  return (
    <StudentShell
      title="Articles"
      description="A calm editorial home for IELTS guidance once real articles are published."
    >
      <div className="grid gap-6">
        <section className="glass-panel relative grid min-h-96 overflow-hidden rounded-[22px] border lg:grid-cols-[minmax(0,1.1fr)_minmax(19rem,0.75fr)]">
          <div className="relative z-10 flex flex-col justify-center p-6 sm:p-8 lg:p-10">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-primary">
              <PrepNovaIcon name="articles" className="h-4 w-4" />
              PrepNova editorial
            </div>
            <h2 className="mt-4 max-w-2xl text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl">
              Thoughtful IELTS reading deserves a real publishing home
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
              No learner articles are published in this application yet. There is no article feed,
              category index, author archive, or saved-reading model, so no featured story or
              popularity ranking is fabricated here.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button asChild className="min-h-11">
                <Link href="/help">
                  Browse the Help Center
                  <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="outline" className="min-h-11">
                <Link href="/study-plan">Open Learn &amp; Improve</Link>
              </Button>
            </div>
          </div>
          <div className="relative hidden place-items-center overflow-hidden border-l border-border/55 bg-warning-subtle/35 lg:grid">
            <span className="pointer-events-none absolute left-8 top-6 text-8xl font-black leading-none text-primary/10">
              “
            </span>
            <PrepNovaIllustration route="articles" className="h-72 w-72" priority />
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.8fr)]">
          <article className="state-panel grid justify-items-center rounded-[22px] border border-dashed border-border p-7 text-center sm:p-9">
            <PrepNovaStateIllustration name="empty-articles" className="h-36 w-44" />
            <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              No published stories
            </p>
            <h2 className="mt-2 text-xl font-bold text-foreground">The editorial feed is empty</h2>
            <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Real titles, excerpts, authors, dates, reading times, categories, and article links will
              belong here only when a publishing source is connected.
            </p>
          </article>

          <aside className="glass-panel rounded-[22px] border p-5 sm:p-6">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="help-center" className="h-5 w-5" />
            </span>
            <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              Guidance available now
            </p>
            <h2 className="mt-2 text-lg font-bold text-foreground">Find product and study support</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              The Help Center is the current source of real guidance. It remains separate from this
              future editorial feed.
            </p>
            <Link
              href="/help"
              className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Go to Help Center
              <PrepNovaIcon name="arrow-up-right" className="h-4 w-4" />
            </Link>
          </aside>
        </section>
      </div>
    </StudentShell>
  );
}
