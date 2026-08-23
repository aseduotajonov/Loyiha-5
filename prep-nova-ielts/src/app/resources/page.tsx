import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaIllustration,
  PrepNovaStateIllustration,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { requireAuth } from "@/lib/rbac";

const liveLearningTools: Array<{
  href: string;
  icon: PrepNovaIconName;
  title: string;
  description: string;
}> = [
  {
    href: "/study-plan",
    icon: "learn-improve",
    title: "Follow your study plan",
    description: "Open the personalized tasks and weekly checkpoints already available to you.",
  },
  {
    href: "/tests",
    icon: "all-tests",
    title: "Practise with published tests",
    description: "Browse the real Listening, Reading, Writing, Speaking, and mock tests in the library.",
  },
  {
    href: "/vocabulary",
    icon: "vocabulary",
    title: "Review vocabulary",
    description: "Continue with saved words, due reviews, and learning-signal suggestions.",
  },
];

export default async function ResourcesPage() {
  await requireAuth("/resources");

  return (
    <StudentShell
      title="Resources"
      description="Practical IELTS materials, kept separate from tests and editorial articles."
    >
      <div className="grid gap-6">
        <section className="action-spotlight glass-panel grid overflow-hidden rounded-[22px] border lg:grid-cols-[minmax(0,1.08fr)_minmax(18rem,0.72fr)]">
          <div className="relative z-10 p-6 sm:p-8 lg:py-10">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              <PrepNovaIcon name="resources" className="h-4 w-4" />
              Resource library
            </div>
            <h2 className="mt-3 max-w-xl text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              No study resources have been published here yet
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              This version of PrepNova has no resource catalog, file-delivery flow, or video library
              to search. The page stays honest and empty until those real systems and access rules
              are connected.
            </p>
            <Button asChild className="mt-6 min-h-11">
              <Link href="/study-plan">
                Continue with your study plan
                <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
              </Link>
            </Button>
          </div>
          <div className="relative hidden min-h-80 place-items-center overflow-hidden border-l border-border/55 bg-primary-subtle/45 lg:grid">
            <PrepNovaIllustration route="resources" className="h-72 w-72" priority />
          </div>
        </section>

        <section aria-labelledby="resources-live-tools">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
              Available now
            </p>
            <h2 id="resources-live-tools" className="mt-1 text-xl font-bold text-foreground">
              Keep learning with live PrepNova tools
            </h2>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {liveLearningTools.map((tool) => (
              <Link
                key={tool.href}
                href={tool.href}
                className="glass-panel group rounded-[22px] border p-5 transition hover:-translate-y-0.5 hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-subtle text-primary">
                  <PrepNovaIcon name={tool.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-bold text-foreground">{tool.title}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{tool.description}</p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  Open
                  <PrepNovaIcon name="arrow-up-right" className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="state-panel grid justify-items-center rounded-[22px] border border-dashed border-border p-7 text-center sm:p-9">
          <PrepNovaStateIllustration name="empty-resources" className="h-32 w-40" />
          <h2 className="mt-3 text-lg font-bold text-foreground">The catalog is empty</h2>
          <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
            When real guides, worksheets, videos, templates, or checklists are published, their
            format, skill, level, and access status can be shown here without invented placeholders.
          </p>
        </section>
      </div>
    </StudentShell>
  );
}
