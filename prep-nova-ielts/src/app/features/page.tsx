import { SPEAKING_ENABLED } from "@/constants/speaking";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  ClipboardList,
  Headphones,
  LineChart,
  Mic2,
  PenTool,
} from "lucide-react";
import { CtaBand } from "@/components/marketing/cta-band";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "IELTS practice features",
  description:
    "Explore PrepNova skill practice, study planning, feedback, review, and progress tools.",
};

export default function FeaturesPage() {
  return (
    <div className="bg-white dark:bg-background">
      <PageHeader
        eyebrow="Features"
        title="Everything you need,"
        highlight="in one place."
        description="Diagnostics, practice, AI review, planning, and analytics, connected into one preparation workflow."
      >
        <Button asChild size="lg" className="h-12 rounded-xl px-6">
          <Link href="/tests/diagnostic" prefetch={false}>
            Take the free diagnostic
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="outline"
          className="h-12 rounded-xl px-6"
        >
          <Link href="/pricing" prefetch={false}>
            See pricing
          </Link>
        </Button>
      </PageHeader>

      <section className="px-5 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="mx-auto grid max-w-[1200px] gap-4 md:grid-cols-6">
          {/* Large: skill practice */}
          <article className="relative overflow-hidden rounded-[28px] bg-[#0d1530] p-8 text-white md:col-span-4 md:p-10">
            <div
              className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-primary/45 blur-[90px]"
              aria-hidden="true"
            />
            <div className="relative">
              <FeatureIcon icon={Headphones} dark />
              <h2 className="mt-10 max-w-md text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                Skill practice in real IELTS formats
              </h2>
              <p className="mt-3 max-w-md text-[15px] leading-7 text-white/65">
                {SPEAKING_ENABLED
                  ? "Train Listening, Reading, Writing, and Speaking with focused, exam-style tasks."
                  : "Train Listening, Reading, and Writing with focused, exam-style tasks."}
              </p>
              <div className="mt-8 flex flex-wrap gap-2">
                {["Listening", "Reading", "Writing", "Speaking"].map(
                  (skill) => {
                    const soon = skill === "Speaking" && !SPEAKING_ENABLED;
                    return (
                      <span
                        key={skill}
                        className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-sm font-semibold"
                      >
                        {skill}
                        {soon ? (
                          <span className="ml-1.5 text-xs text-[#fdba74]">
                            soon
                          </span>
                        ) : null}
                      </span>
                    );
                  },
                )}
              </div>
            </div>
          </article>

          {/* Tall-ish: AI writing */}
          <FeatureCard
            className="md:col-span-2"
            icon={PenTool}
            tone="bg-writing-subtle text-writing-strong"
            title="AI Writing checker"
            text="Essays reviewed against the four IELTS criteria, with revision guidance."
          >
            <ul className="mt-6 grid gap-2.5" aria-label="Writing criteria">
              {[
                ["Task response", 78],
                ["Coherence & cohesion", 66],
                ["Lexical resource", 72],
                ["Grammar range", 60],
              ].map(([label, value]) => (
                <li key={label} className="grid gap-1">
                  <span className="text-xs font-semibold text-muted-foreground">
                    {label}
                  </span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-writing-subtle">
                    <span
                      className="block h-full rounded-full bg-writing"
                      style={{ width: `${value}%` }}
                    />
                  </span>
                </li>
              ))}
            </ul>
          </FeatureCard>

          <FeatureCard
            className="md:col-span-2"
            icon={Mic2}
            tone="bg-speaking-subtle text-speaking-strong"
            title="AI Speaking partner"
            badge={SPEAKING_ENABLED ? undefined : "Soon"}
            text={
              SPEAKING_ENABLED
                ? "Prompt-based answers with transcripts and structured feedback."
                : "Recorded Part 1–3 practice with transcripts is on its way."
            }
          />
          <FeatureCard
            className="md:col-span-2"
            icon={ClipboardList}
            tone="bg-listening-subtle text-listening-strong"
            title="Multi-skill simulations"
            text="Timed sessions that combine several skills, clearly labeled as practice."
          />
          <FeatureCard
            className="md:col-span-2"
            icon={Brain}
            tone="bg-reading-subtle text-reading-strong"
            title="Study planning"
            text="Daily work planned around your target band, weak skill, and exam date."
          />

          {/* Wide: analytics */}
          <article className="relative overflow-hidden rounded-[28px] border border-border bg-gradient-to-br from-primary-subtle via-white to-white p-8 dark:via-card dark:to-card md:col-span-6 md:p-10">
            <div className="grid items-center gap-8 md:grid-cols-[1fr_1.2fr]">
              <div>
                <FeatureIcon icon={LineChart} />
                <h2 className="mt-8 text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                  Progress you can actually read
                </h2>
                <p className="mt-3 max-w-md text-[15px] leading-7 text-muted-foreground">
                  Track results, mistakes, vocabulary, and readiness, with
                  measured scores and estimates always labeled.
                </p>
              </div>
              <div
                className="flex h-40 items-end gap-2.5 rounded-2xl border border-border bg-white/70 p-5 dark:bg-white/[0.03]"
                aria-hidden="true"
              >
                {[38, 46, 44, 58, 55, 66, 72, 70, 82, 88].map(
                  (value, index) => (
                    <span
                      key={index}
                      className="flex-1 rounded-t-lg bg-gradient-to-t from-primary to-[#8b5cf6]"
                      style={{
                        height: `${value}%`,
                        opacity: 0.35 + index * 0.065,
                      }}
                    />
                  ),
                )}
              </div>
            </div>
          </article>
        </div>
      </section>

      <CtaBand />
    </div>
  );
}

function FeatureIcon({
  icon: Icon,
  dark = false,
}: {
  icon: typeof Headphones;
  dark?: boolean;
}) {
  return (
    <span
      className={`grid h-12 w-12 place-items-center rounded-2xl ${
        dark ? "bg-white/10 text-white" : "bg-primary-subtle text-primary"
      }`}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
  );
}

function FeatureCard({
  icon: Icon,
  tone,
  title,
  text,
  badge,
  className = "",
  children,
}: {
  icon: typeof Headphones;
  tone: string;
  title: string;
  text: string;
  badge?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <article
      className={`flex flex-col rounded-[28px] border border-border bg-[#fbfbfd] p-7 transition duration-200 hover:-translate-y-1 hover:bg-white hover:shadow-[0_20px_44px_rgba(16,24,40,0.08)] dark:hover:bg-card ${className}`}
    >
      <span className={`grid h-12 w-12 place-items-center rounded-2xl ${tone}`}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      {children}
      <h2 className="mt-auto flex items-center gap-2 pt-10 text-lg font-bold tracking-[-0.02em]">
        {title}
        {badge ? (
          <span className="rounded-full bg-speaking-subtle px-2 py-0.5 text-[11px] font-bold text-speaking-strong">
            {badge}
          </span>
        ) : null}
      </h2>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">{text}</p>
    </article>
  );
}
