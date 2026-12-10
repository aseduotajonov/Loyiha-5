import Link from "next/link";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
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
    accent: "from-reading/70",
  },
  {
    href: "/writing",
    icon: "writing" as const,
    title: "Review a Writing plan",
    description: "Write a Task 1 or Task 2 answer and get band feedback.",
    tone: "bg-writing-subtle text-writing-strong",
    accent: "from-writing/70",
  },
  {
    href: "/speaking",
    icon: "speaking" as const,
    title: "Practise Speaking follow-ups",
    description: "Record answers and get feedback on fluency and vocabulary.",
    tone: "bg-speaking-subtle text-speaking-strong",
    accent: "from-speaking/70",
  },
  {
    href: "/tests/listening",
    icon: "listening" as const,
    title: "Check a Listening answer",
    description: "Take a Listening test and review every answer you missed.",
    tone: "bg-listening-subtle text-listening-strong",
    accent: "from-listening/70",
  },
  {
    href: "/vocabulary",
    icon: "vocabulary" as const,
    title: "Build vocabulary recall",
    description: "Review saved words at the right time so they stick.",
    tone: "bg-primary-subtle text-primary",
    accent: "from-primary/70",
  },
].filter((tool) => SPEAKING_ENABLED || tool.href !== "/speaking").slice(0, 4);

const steps = [
  {
    title: "Pick a skill",
    description: "Choose the area you want feedback on from the tools above.",
  },
  {
    title: "Do the task",
    description: "Answer a test or write a response inside PrepNova.",
  },
  {
    title: "Read the feedback",
    description: "See what worked, what cost you marks, and what to fix next.",
  },
];

export default async function AskAiPage() {
  const session = await requireAuth("/ask-ai");
  const user = await getStudentProfile(session.user.id);
  const focusSkill = user.profile?.weakestSkill
    ? skillLabels[user.profile.weakestSkill]
    : null;
  const targetBand = user.profile?.targetBand ?? null;

  return (
    <StudentShell
      title="Ask AI"
      description="Get IELTS feedback tailored to your target band."
    >
      <section
        className="pn-learner-hero pn-tone-violet rounded-[28px] p-6 sm:p-8 lg:p-10"
        aria-labelledby="ask-ai-starter-title"
      >
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a5b4fc]" />
              AI coach · chat coming soon
            </span>
            <h2
              id="ask-ai-starter-title"
              className="mt-5 max-w-xl text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl"
            >
              Where do you want to{" "}
              <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                improve today?
              </span>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-6 text-white/70">
              Until the chat coach launches, each tool below gives you instant,
              AI-assisted feedback on real IELTS-style work.
            </p>
          </div>

          <div className="rounded-3xl border border-white/12 bg-white/[0.07] p-5 backdrop-blur-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
              Your study context
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.08] p-4">
                <dt className="text-xs font-medium text-white/60">
                  Target band
                </dt>
                <dd className="mt-1 text-3xl font-bold tracking-tight text-white">
                  {targetBand ?? "—"}
                </dd>
              </div>
              <div className="rounded-2xl bg-white/[0.08] p-4">
                <dt className="text-xs font-medium text-white/60">Focus</dt>
                <dd className="mt-2 text-base font-bold leading-tight text-white">
                  {focusSkill ?? "Not set"}
                </dd>
              </div>
            </dl>
            <Link
              href="/profile?section=study"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl px-1 text-xs font-semibold text-[#c7d2fe] transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <PrepNovaIcon name="edit" className="h-4 w-4" />
              {targetBand || focusSkill
                ? "Edit study context"
                : "Set your target and focus"}
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="ask-ai-tools-title" className="grid gap-4">
        <div>
          <h2
            id="ask-ai-tools-title"
            className="text-lg font-bold tracking-tight"
          >
            Get AI feedback now
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Every tool is live today and uses your saved target band.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {studyTools.map((tool) => {
            const recommended =
              focusSkill !== null &&
              tool.title.toLowerCase().includes(focusSkill.toLowerCase());
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="glass-card glass-card-interactive group relative flex flex-col overflow-hidden rounded-3xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${tool.accent} to-transparent`}
                />
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`grid h-11 w-11 place-items-center rounded-2xl ${tool.tone}`}
                  >
                    <PrepNovaIcon name={tool.icon} className="h-5 w-5" />
                  </span>
                  {recommended ? (
                    <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-[11px] font-bold text-primary">
                      Your focus
                    </span>
                  ) : null}
                </div>
                <h3 className="mt-5 text-[15px] font-bold leading-snug transition-colors group-hover:text-primary">
                  {tool.title}
                </h3>
                <p className="mt-2 flex-1 text-[13px] leading-5 text-muted-foreground">
                  {tool.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-primary">
                  Start
                  <PrepNovaIcon
                    name="arrow-right"
                    className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section
          className="glass-panel rounded-3xl border p-6"
          aria-labelledby="ask-ai-steps-title"
        >
          <h2 id="ask-ai-steps-title" className="text-base font-bold">
            How AI feedback works
          </h2>
          <ol className="mt-5 grid gap-4 sm:grid-cols-3">
            {steps.map((step, index) => (
              <li key={step.title} className="relative">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-primary to-[#6366f1] text-sm font-bold text-white shadow-[0_8px_18px_rgba(49,87,225,0.3)]">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-bold">{step.title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
                  {step.description}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section
          className="glass-panel rounded-3xl border p-6"
          aria-labelledby="chat-history-title"
        >
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-writing-subtle text-writing-strong">
              <PrepNovaIcon name="history" className="h-5 w-5" />
            </span>
            <div>
              <h2 id="chat-history-title" className="text-base font-bold">
                Chat history
              </h2>
              <p className="text-xs text-muted-foreground">No chats yet</p>
            </div>
          </div>
          <p className="mt-4 rounded-2xl border border-dashed border-border p-4 text-xs leading-5 text-muted-foreground">
            Your conversations with the AI coach will appear here once chat
            launches.{" "}
            {SPEAKING_ENABLED
              ? "Writing and Speaking feedback are already available in their own sections."
              : "Writing feedback is already available in the Writing section."}
          </p>
        </section>
      </div>
    </StudentShell>
  );
}
