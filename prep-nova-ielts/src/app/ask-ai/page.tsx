import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaIllustration,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { requireAuth } from "@/lib/rbac";
import { getStudentProfile, skillLabels } from "@/lib/student-dashboard";

const studyTools = [
  {
    href: "/tests/reading",
    icon: "reading" as const,
    title: "Explain a Reading answer",
    description:
      "Take a Reading test and see why each answer is right or wrong.",
    tone: "bg-reading-subtle text-reading-strong",
  },
  {
    href: "/writing",
    icon: "writing" as const,
    title: "Review a Writing plan",
    description: "Write a Task 1 or Task 2 answer and get band feedback.",
    tone: "bg-writing-subtle text-writing-strong",
  },
  {
    href: "/speaking",
    icon: "speaking" as const,
    title: "Practise Speaking follow-ups",
    description: "Record answers and get feedback on fluency and vocabulary.",
    tone: "bg-speaking-subtle text-speaking-strong",
  },
  {
    href: "/tests/listening",
    icon: "listening" as const,
    title: "Check a Listening answer",
    description: "Take a Listening test and review every answer you missed.",
    tone: "bg-listening-subtle text-listening-strong",
  },
  {
    href: "/vocabulary",
    icon: "vocabulary" as const,
    title: "Build vocabulary recall",
    description: "Review saved words at the right time so they stick.",
    tone: "bg-primary-subtle text-primary",
  },
].filter((tool) => SPEAKING_ENABLED || tool.href !== "/speaking").slice(0, 4);

export default async function AskAiPage() {
  const session = await requireAuth("/ask-ai");
  const user = await getStudentProfile(session.user.id);
  const focusSkill = user.profile?.weakestSkill
    ? skillLabels[user.profile.weakestSkill]
    : null;

  return (
    <StudentShell
      title="Ask AI"
      description="Get IELTS feedback tailored to your target band."
    >
      <div className="grid gap-5 xl:grid-cols-[14rem_minmax(0,1fr)_17rem]">
        <aside
          className="glass-panel h-fit rounded-[22px] border p-4 sm:p-5"
          aria-labelledby="chat-history-title"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-writing-subtle text-writing-strong">
              <PrepNovaIcon name="history" className="h-5 w-5" />
            </span>
            <h2 id="chat-history-title" className="text-sm font-bold">
              Chat history
            </h2>
          </div>
          <div className="mt-5 rounded-2xl border border-dashed border-border bg-white/55 p-4 text-center">
            <p className="text-sm font-bold">No chats yet</p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Your conversations with the AI coach will appear here once chat
              launches.
            </p>
          </div>
          <p className="mt-4 flex items-start gap-2 text-[11px] leading-5 text-muted-foreground">
            <PrepNovaIcon name="info" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {SPEAKING_ENABLED
              ? "Writing and Speaking feedback are already available in their own sections."
              : "Writing feedback is already available in the Writing section."}
          </p>
        </aside>

        <section
          className="glass-panel relative grid min-h-[36rem] content-center overflow-hidden rounded-[24px] border p-6 sm:p-8"
          aria-labelledby="ask-ai-starter-title"
        >
          <PrepNovaIllustration
            route="ask-ai"
            className="pointer-events-none absolute -right-24 -top-24 hidden h-80 w-80 opacity-30 lg:block"
            priority
          />
          <div className="relative z-10">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-writing-subtle text-writing-strong shadow-sm">
              <PrepNovaIcon name="ask-ai" className="h-6 w-6" />
            </span>
            <h2
              id="ask-ai-starter-title"
              className="mt-5 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Where do you want to improve today?
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
              An AI chat coach is coming soon. Until then, pick a skill below:
              each one gives you instant, AI-assisted feedback on your work.
            </p>

            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {studyTools.map((tool) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className="group rounded-2xl border border-border/80 bg-white/72 p-4 transition hover:border-primary/30 hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={`grid h-10 w-10 place-items-center rounded-xl ${tool.tone}`}
                  >
                    <PrepNovaIcon name={tool.icon} className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-sm font-bold group-hover:text-primary">
                    {tool.title}
                  </h3>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    {tool.description}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                    Start
                    <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <aside
          className="glass-card h-fit rounded-[22px] border p-5"
          aria-labelledby="study-context-title"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="study-context-title" className="text-sm font-bold">
              Study context
            </h2>
            <PrepNovaIcon name="target" className="h-5 w-5 text-primary" />
          </div>

          <dl className="mt-5 grid gap-5">
            <div className="border-b border-border/70 pb-5">
              <dt className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                <PrepNovaIcon name="target" className="h-4 w-4 text-writing-strong" />
                Target band
              </dt>
              <dd className="mt-2 text-2xl font-bold text-primary">
                {user.profile?.targetBand ?? "Not set"}
              </dd>
              <p className="mt-1 text-[11px] text-muted-foreground">
                From your saved profile
              </p>
            </div>
            <div>
              <dt className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
                <PrepNovaIcon
                  name="learning"
                  className="h-4 w-4 text-reading-strong"
                />
                Study focus
              </dt>
              <dd className="mt-2 text-sm font-bold text-foreground">
                {focusSkill ?? "Not selected"}
              </dd>
              <p className="mt-1 text-[11px] leading-5 text-muted-foreground">
                {focusSkill
                  ? "Based on your saved weakest skill."
                  : "Choose a focus in Settings."}
              </p>
            </div>
          </dl>

          <Link
            href="/profile?section=study"
            className="mt-6 flex min-h-11 items-center justify-center gap-2 rounded-[10px] border border-border bg-white/70 px-4 text-xs font-bold text-primary transition hover:border-primary/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <PrepNovaIcon name="edit" className="h-4 w-4" />
            Edit study context
          </Link>
        </aside>
      </div>
    </StudentShell>
  );
}
