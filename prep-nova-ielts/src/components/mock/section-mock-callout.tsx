import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";

/** Points from a skill's practice library to that skill's full-paper mock. */
export function SectionMockCallout({
  skill,
}: {
  skill: "listening" | "reading";
}) {
  const listening = skill === "listening";
  return (
    <section className="flex flex-col gap-4 rounded-3xl border border-primary/25 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <PrepNovaSkillIcon name={skill} className="h-11 w-11 shrink-0" />
        <div>
          <h2 className="text-sm font-bold">
            {listening ? "Listening mock" : "Reading mock"}
          </h2>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
            {listening
              ? "All four parts as one test: 40 questions, 40 minutes, one band."
              : "All three passages as one test: 40 questions, 60 minutes, one band."}
          </p>
        </div>
      </div>
      <Link
        href={`/full-mock?type=${skill}`}
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-bold text-primary-foreground transition hover:brightness-110"
      >
        Take a {listening ? "Listening" : "Reading"} mock
        <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}
