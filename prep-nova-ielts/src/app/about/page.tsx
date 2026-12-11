import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Compass, Eye, ShieldCheck, Target } from "lucide-react";
import { CtaBand } from "@/components/marketing/cta-band";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/reveal";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn how PrepNova connects IELTS practice, feedback, review, and study planning for independent learners.",
};

const principles = [
  {
    icon: Target,
    title: "Start from evidence",
    text: "A diagnostic sets your baseline, so practice targets real weaknesses instead of guesses.",
  },
  {
    icon: Compass,
    title: "One next step",
    text: "Every result ends with a single, focused task worth doing next.",
  },
  {
    icon: Eye,
    title: "Honest estimates",
    text: "Measured scores and AI estimates are labeled clearly, never overstated.",
  },
  {
    icon: ShieldCheck,
    title: "Independent",
    text: "A self-study tool, not an official IELTS test, certified score, or teacher-led course.",
  },
] as const;

export default function AboutPage() {
  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        eyebrow="About PrepNova"
        title="IELTS preparation"
        highlight="with structure."
        description="PrepNova connects diagnostics, focused practice, feedback, and progress tracking in one independent study workspace."
      >
        <Button asChild size="lg" className="h-12 rounded-xl px-6">
          <Link href="/features">
            Explore features
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </PageHeader>

      <section className="px-5 pb-4 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <div>
            <p className="text-sm font-semibold text-primary">Our approach</p>
            <h2 className="text-balance mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
              Built for learners who study on their own.
            </h2>
          </div>
          <div className="grid gap-5 text-[17px] leading-8 text-muted-foreground">
            <p>
              PrepNova IELTS is designed for learners who want a practical path
              to exam day. It combines skill practice, mock testing, AI-assisted
              feedback, and study planning in one workspace.
            </p>
            <p>
              Administrative tools support publishing and managing practice
              content. PrepNova does not claim to provide an official IELTS
              test, certified score, or teacher-led course.
            </p>
          </div>
        </div>

        <Reveal
          variant="group"
          className="mx-auto mt-16 grid max-w-[1200px] gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {principles.map((item, index) => (
            <div
              key={item.title}
              className="group relative overflow-hidden rounded-3xl border border-border bg-surface-sunken p-6 transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-[0_20px_44px_rgba(16,24,40,0.08)]"
            >
              <span className="absolute right-5 top-4 text-5xl font-bold tracking-[-0.05em] text-primary/[0.07]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-primary-subtle text-primary">
                <item.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-8 text-lg font-bold tracking-[-0.02em]">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {item.text}
              </p>
            </div>
          ))}
        </Reveal>
      </section>

      <CtaBand />
    </div>
  );
}
