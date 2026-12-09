import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaIllustration,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";

const connectedLearningRoutes = [
  {
    href: "/study-plan",
    icon: "learn-improve" as const,
    title: "Follow your study plan",
    description: "Continue the real activities already scheduled for you.",
  },
  {
    href: "/tests",
    icon: "all-tests" as const,
    title: "Practise an IELTS skill",
    description: "Choose from published tests and resume saved attempts.",
  },
  {
    href: "/articles",
    icon: "articles" as const,
    title: "Read learning articles",
    description: "Use the editorial content currently available in PrepNova.",
  },
];

export default async function CommunityPage() {
  await requireAuth("/community");

  return (
    <StudentShell
      title="Community"
      description="A calm peer-learning space, once posting and moderation are fully connected."
    >
      <section
        className="glass-panel relative grid min-h-[19rem] items-center gap-8 overflow-hidden rounded-[24px] border p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_19rem] lg:px-10"
        aria-labelledby="community-introduction-title"
      >
        <div className="relative z-10 max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full bg-speaking-subtle px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-speaking-strong">
            <PrepNovaIcon name="community" className="h-3.5 w-3.5" />
            New community state
          </p>
          <h2
            id="community-introduction-title"
            className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl"
          >
            Learn alongside others without the noise
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
            Community discussions are not enabled in this product yet. Posts,
            replies, study circles, joining, reporting, and moderation must all
            be connected before learners can safely share content.
          </p>
          <Link
            href="/study-plan"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            Continue learning
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        </div>
        <PrepNovaIllustration
          route="community"
          className="mx-auto hidden h-64 w-64 opacity-90 md:block"
          priority
        />
      </section>

      <section className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(17rem,0.65fr)]">
        <div className="glass-panel rounded-[22px] border p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="learning" className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold">Keep learning now</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                These destinations use connected PrepNova data.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            {connectedLearningRoutes.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="group rounded-2xl border border-border/80 bg-white/65 p-4 transition hover:border-primary/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
                  <PrepNovaIcon name={item.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-sm font-bold group-hover:text-primary">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {item.description}
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  Open
                  <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
                </span>
              </Link>
            ))}
          </div>
        </div>

        <aside
          className="glass-card rounded-[22px] border p-5 sm:p-6"
          aria-labelledby="community-safeguards-title"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-reading-subtle text-reading-strong">
              <PrepNovaIcon name="shield" className="h-5 w-5" />
            </span>
            <h2 id="community-safeguards-title" className="text-base font-bold">
              Before community opens
            </h2>
          </div>
          <ul className="mt-5 grid gap-3 text-xs leading-5 text-muted-foreground">
            <Safeguard>
              Privacy controls must protect learner profile details.
            </Safeguard>
            <Safeguard>
              Reporting and moderation must work before posts are published.
            </Safeguard>
            <Safeguard>
              Member and challenge counts must come from real participation.
            </Safeguard>
          </ul>
          <div className="mt-5 flex items-center gap-3 rounded-2xl border border-dashed border-border bg-white/45 p-3">
            <PrepNovaStateIllustration
              name="empty-community"
              className="h-16 w-20 shrink-0"
            />
            <p className="text-xs leading-5 text-muted-foreground">
              No posts, study circles, or challenges are stored.
            </p>
          </div>
        </aside>
      </section>
    </StudentShell>
  );
}

function Safeguard({ children }: { children: React.ReactNode }) {
  return (
    <li className="flex gap-2.5">
      <PrepNovaIcon
        name="check"
        className="mt-0.5 h-4 w-4 shrink-0 text-reading-strong"
      />
      <span>{children}</span>
    </li>
  );
}
