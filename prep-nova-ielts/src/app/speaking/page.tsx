import type { Metadata } from "next";
import Link from "next/link";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { StudentShell } from "@/components/student/student-shell";
import { PrepNovaSkillIcon } from "@/components/prepnova/prepnova-assets";
import { SPEAKING_ENABLED, speakingDisclaimer } from "@/constants/speaking";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Speaking" };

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
          className="pn-learner-hero pn-tone-pink rounded-[28px] p-6 sm:p-8"
        >
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-center">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#c4b5fd]" aria-hidden="true" />
                Coming soon
              </span>
              <h2
                id="speaking-soon-title"
                className="mt-4 max-w-xl text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl"
              >
                Speaking practice is{" "}
                <span className="bg-gradient-to-r from-[#a5b4fc] to-[#c4b5fd] bg-clip-text text-transparent">
                  on its way
                </span>
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-white/70 sm:text-base sm:leading-7">
                Until it opens, keep your preparation moving with Listening, Reading, and
                Writing — your progress there carries straight into your overall band.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/writing"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center rounded-xl bg-surface px-5 text-sm font-bold text-foreground hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
                >
                  Practise Writing instead
                </Link>
                <Link
                  href="/tests"
                  prefetch={false}
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Browse all tests
                </Link>
              </div>
            </div>
            <div className="mx-auto grid h-40 w-40 place-items-center rounded-[32px] border border-white/15 bg-white/[0.08] lg:h-48 lg:w-48">
              <div className="grid h-28 w-28 place-items-center rounded-3xl bg-surface lg:h-32 lg:w-32">
                <PrepNovaSkillIcon name="speaking" className="h-16 w-16 lg:h-20 lg:w-20" />
              </div>
            </div>
          </div>
        </section>

        <section aria-labelledby="speaking-planned-title" className="grid gap-4">
          <h2 id="speaking-planned-title" className="text-lg font-bold text-foreground">
            What Speaking will include
          </h2>
          <ul className="grid gap-4 md:grid-cols-3">
            {plannedFeatures.map((feature, index) => (
              <li
                key={feature.title}
                className="surface-card relative overflow-hidden rounded-3xl border p-5"
              >
                <span
                  className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-[#6366f1] to-[#7c3aed]"
                  aria-hidden="true"
                />
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-[#7c3aed] text-sm font-bold text-white">
                  {index + 1}
                </span>
                <p className="mt-4 text-sm font-bold text-foreground">{feature.title}</p>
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
      <p className="rounded-2xl border border-speaking/15 bg-speaking-subtle px-4 py-3 text-xs leading-5 text-muted-foreground">
        {speakingDisclaimer}
      </p>
    </StudentShell>
  );
}
