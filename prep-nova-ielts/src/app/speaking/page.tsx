import Link from "next/link";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { StudentShell } from "@/components/student/student-shell";
import { PrepNovaSkillIcon } from "@/components/prepnova/prepnova-assets";
import { buttonVariants } from "@/components/ui/button";
import { SPEAKING_ENABLED, speakingDisclaimer } from "@/constants/speaking";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

const plannedFeatures = [
  {
    title: "All three parts",
    description: "Part 1 questions, Part 2 cue cards with preparation time, and Part 3 discussion.",
  },
  {
    title: "Recorded answers",
    description: "Speak into your microphone and listen back to every response.",
  },
  {
    title: "Band-style feedback",
    description: "Estimated scores for fluency, vocabulary, grammar, and pronunciation.",
  },
];

export default async function SpeakingPage() {
  const session = await requireAuth("/speaking");

  if (!SPEAKING_ENABLED) {
    return (
      <StudentShell
        title="Speaking"
        description="Speaking practice is part of an upcoming PrepNova update."
      >
        <section
          aria-labelledby="speaking-soon-title"
          className="skill-card--speaking glass-panel grid gap-8 rounded-[22px] border p-6 sm:p-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-center"
        >
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-speaking-subtle px-3 py-1 text-xs font-bold uppercase tracking-[0.08em] text-speaking-strong">
              Coming soon
            </span>
            <h2
              id="speaking-soon-title"
              className="mt-4 max-w-xl text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl"
            >
              Speaking practice is on its way
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              We&apos;re building Speaking as a future part of PrepNova. Until it
              opens, keep your preparation moving with Listening, Reading, and
              Writing — your progress there carries straight into your overall
              band.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/writing"
                prefetch={false}
                className={buttonVariants({ variant: "skillWriting" })}
              >
                Practise Writing instead
              </Link>
              <Link
                href="/tests"
                prefetch={false}
                className={buttonVariants({ variant: "outline" })}
              >
                Browse all tests
              </Link>
            </div>
          </div>
          <div className="mx-auto grid h-40 w-40 place-items-center rounded-[28px] bg-speaking-subtle lg:h-48 lg:w-48">
            <PrepNovaSkillIcon name="speaking" className="h-20 w-20 lg:h-24 lg:w-24" />
          </div>
        </section>

        <section aria-labelledby="speaking-planned-title" className="grid gap-4">
          <h2 id="speaking-planned-title" className="text-lg font-bold text-foreground">
            What Speaking will include
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {plannedFeatures.map((feature) => (
              <li
                key={feature.title}
                className="glass-panel rounded-2xl border p-5"
              >
                <p className="text-sm font-bold text-foreground">{feature.title}</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {feature.description}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </StudentShell>
    );
  }

  const data = await getLearnerLibrary(session.user.id, "speaking");
  const items = filterLearnerLibrary(data.items, "Speaking");
  return (
    <StudentShell
      title="Speaking"
      description="Build fluency, confidence, and response quality across published IELTS Speaking prompts."
    >
      <LibrarySummaryCards data={data} skill="Speaking" />
      <LearnerPracticeLibrary
        items={items}
        skill="Speaking"
        searchPlaceholder="Search speaking prompts..."
      />
      <p className="rounded-xl border border-speaking/15 bg-speaking-subtle px-4 py-3 text-xs leading-5 text-muted-foreground">
        {speakingDisclaimer}
      </p>
    </StudentShell>
  );
}
