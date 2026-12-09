import type { Metadata } from "next";
import { visiblePlanFeatures } from "@/constants/speaking";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  FileCheck2,
  Headphones,
  LayoutDashboard,
  LineChart,
  Mic2,
  PenLine,
  Play,
  ShieldCheck,
  Target,
  WandSparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { prepnovaBrand } from "@/components/prepnova/prepnova-assets";
import {
  formatPlanFeature,
  formatPlanPrice,
  planCatalog,
} from "@/constants/billing";
import { faqs } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "Intelligent IELTS preparation",
  description:
    "Practise Listening, Reading, Writing, and Speaking with reliable progress tracking and actionable feedback.",
};

const skills = [
  {
    title: "Listening",
    href: "/tests/listening",
    icon: Headphones,
    tone: "bg-listening-subtle text-listening-strong",
    detail:
      "Audio-led practice with saved answers, review flags, and raw-score feedback.",
    points: [
      "Four-part practice",
      "IELTS question formats",
      "Audio readiness check",
    ],
  },
  {
    title: "Reading",
    href: "/tests/reading",
    icon: BookOpenCheck,
    tone: "bg-reading-subtle text-reading-strong",
    detail:
      "Focused passage practice with question-type analysis and evidence-led review.",
    points: [
      "Academic-style passages",
      "Responsive passage view",
      "Review and explanations",
    ],
  },
  {
    title: "Writing",
    href: "/writing",
    icon: PenLine,
    tone: "bg-writing-subtle text-writing-strong",
    detail:
      "Task 1 and Task 2 drafting with recovery, criterion feedback, and revision guidance.",
    points: [
      "Autosaved drafts",
      "Four-criterion review",
      "Revision-focused feedback",
    ],
  },
  {
    title: "Speaking",
    href: "/speaking",
    icon: Mic2,
    tone: "bg-speaking-subtle text-speaking-strong",
    detail:
      "Part 1, 2, and 3 recording practice with transcript and structured feedback.",
    points: [
      "Microphone preflight",
      "Timed cue-card practice",
      "Playback and transcript",
    ],
  },
] as const;

const aiFeatures = [
  {
    icon: FileCheck2,
    eyebrow: "AI Writing Reviewer",
    title: "Feedback that points to the next revision.",
    text: "Review Task 1 and Task 2 against Task Achievement or Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy.",
    note: "AI band estimates are study guidance, not official examiner scores.",
  },
  {
    icon: Mic2,
    eyebrow: "AI Speaking Partner",
    title: "Practise the structure before exam day.",
    text: "Move through Parts 1, 2, and 3, then review your recording, transcript, language patterns, and criterion-level feedback.",
    note: "Acoustic observations and AI inference are identified separately.",
  },
  {
    icon: WandSparkles,
    eyebrow: "Adaptive Recommendations",
    title: "Turn saved evidence into one useful action.",
    text: "PrepNova combines recent attempts, open mistakes, target band, exam date, and available study time to recommend the next focused task.",
    note: "When evidence is limited, PrepNova recommends a diagnostic instead of inventing a weakness.",
  },
] as const;

export default function Home() {
  return (
    <div className="bg-background text-foreground">
      <Hero />
      <TrustStrip />
      <DiagnosticSection />

      <section
        id="skills"
        className="scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28"
      >
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="Four skills. One clear system."
            title="IELTS preparation designed around how each skill actually works."
            description="Objective questions, extended writing, and recorded speaking need different workspaces. PrepNova keeps them connected without forcing them into one interaction model."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
            {skills.map((skill) => (
              <Card
                key={skill.title}
                className="group flex h-full flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-primary/25 hover:shadow-xl"
              >
                <CardHeader className="flex-1">
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-xl ${skill.tone}`}
                  >
                    <skill.icon className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <CardTitle className="mt-4 text-2xl">{skill.title}</CardTitle>
                  <CardDescription>{skill.detail}</CardDescription>
                  <ul className="mt-4 grid gap-2 text-sm text-muted-foreground">
                    {skill.points.map((point) => (
                      <li key={point} className="flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-success"
                          aria-hidden="true"
                        />
                        {point}
                      </li>
                    ))}
                  </ul>
                </CardHeader>
                <CardContent>
                  <Link
                    href={skill.href}
                    prefetch={false}
                    className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    Practise {skill.title}
                    <ArrowRight
                      className="h-4 w-4 transition group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section
        id="ai-features"
        className="scroll-mt-20 border-y border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28"
      >
        <div className="mx-auto max-w-7xl">
          <SectionIntro
            eyebrow="AI with clear limits"
            title="Feedback should explain what to do, not just produce a number."
            description="Every estimate is labeled, tied to visible evidence, and followed by a practical revision or practice step."
          />
          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {aiFeatures.map((feature) => (
              <article
                key={feature.eyebrow}
                className="rounded-2xl border border-border bg-background p-6 sm:p-7"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary-subtle text-primary">
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <p className="mt-6 text-sm font-semibold text-primary">
                  {feature.eyebrow}
                </p>
                <h3 className="text-balance mt-2 text-2xl font-semibold tracking-[-0.02em]">
                  {feature.title}
                </h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {feature.text}
                </p>
                <p className="mt-5 border-t border-border pt-4 text-xs leading-5 text-muted-foreground">
                  {feature.note}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <AnalyticsPreview />
      <HowItWorks />
      <PricingPreview />
      <FaqSection />

      <section className="px-4 pb-20 sm:px-6 lg:px-8 lg:pb-28">
        <div className="relative mx-auto max-w-7xl overflow-hidden rounded-3xl bg-[#101828] px-6 py-12 text-white shadow-2xl sm:px-10 lg:flex lg:items-center lg:justify-between lg:gap-12 lg:px-14 lg:py-14">
          <div
            className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-primary/30 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative max-w-3xl">
            <p className="text-sm font-semibold text-[#b9c7ff]">
              Start with evidence
            </p>
            <h2 className="text-balance mt-3 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              Find your starting point, then practise with purpose.
            </h2>
            <p className="mt-4 max-w-2xl text-base leading-7 text-white/65">
              Your diagnostic, attempts, drafts, recordings, and review work
              stay connected to one learning plan.
            </p>
          </div>
          <Button
            asChild
            variant="pricingContrast"
            size="lg"
            className="relative mt-7 w-full lg:mt-0 lg:w-auto"
          >
            <Link href="/tests/diagnostic" prefetch={false}>
              Start Free Diagnostic
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function Hero() {
  return (
    <section
      data-hero
      className="pn-hero-canvas relative isolate overflow-hidden bg-[#fbfbfd] px-5 pb-14 pt-14 sm:px-6 sm:pb-16 sm:pt-16 lg:px-8 lg:pb-20 lg:pt-20"
    >
      <div className="relative mx-auto max-w-[1240px]">
        <div className="mx-auto flex max-w-[980px] flex-col items-center text-center">
          <div className="pn-hero-enter pn-hero-enter--one inline-flex items-center gap-2 text-[13px] font-semibold tracking-[-0.01em] text-muted-foreground sm:text-sm">
            <span
              className="h-1.5 w-1.5 rounded-full bg-primary"
              aria-hidden="true"
            />
            Listening&nbsp; · &nbsp;Reading&nbsp; · &nbsp;Writing&nbsp; ·
            &nbsp;Speaking
          </div>

          <h1 className="pn-hero-enter pn-hero-enter--two mt-5 max-w-[940px] text-[clamp(2.5rem,11.5vw,2.875rem)] font-bold leading-none tracking-[-0.04em] text-foreground md:text-[clamp(3.25rem,5.65vw,4.5rem)] md:tracking-[-0.045em]">
            <span className="block">Master IELTS with</span>{" "}
            <span className="block text-primary">smarter practice.</span>
          </h1>

          <p className="pn-hero-enter pn-hero-enter--three mt-5 max-w-[610px] text-base leading-7 text-muted-foreground sm:mt-6 sm:text-lg sm:leading-8 lg:text-[19px]">
            Practise Listening, Reading, Writing, and Speaking with realistic
            tests, focused feedback, and a clear view of what to improve next.
          </p>

          <div className="pn-hero-enter pn-hero-enter--four mt-7 flex w-full max-w-[430px] flex-col gap-3 sm:mt-8 sm:w-auto sm:max-w-none sm:flex-row">
            <Button
              asChild
              size="lg"
              className="group h-[50px] rounded-[13px] px-6 shadow-[0_8px_22px_rgba(49,87,225,0.18)] transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:shadow-[0_11px_26px_rgba(49,87,225,0.22)] active:translate-y-0 active:scale-[0.99]"
            >
              <Link href="/tests/diagnostic" prefetch={false}>
                Start practising
                <ArrowRight
                  data-icon="inline-end"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="group h-[50px] rounded-[13px] border-[#d6dcea] bg-white px-6 transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:border-[#c5cee1] hover:shadow-[0_9px_22px_rgba(39,57,108,0.08)] active:translate-y-0 active:scale-[0.99]"
            >
              <Link href="/tests" prefetch={false}>
                Explore tests
                <ArrowRight
                  data-icon="inline-end"
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
          </div>
        </div>

        <div className="pn-hero-preview-enter mt-12 sm:mt-16 lg:mt-[76px]">
          <DashboardPreview />
        </div>
      </div>
    </section>
  );
}

function DashboardPreview() {
  const previewSkills = [
    {
      label: "Listening",
      score: "7.0",
      status: "Objective score",
      progress: "78%",
      icon: Headphones,
      tone: "bg-listening-subtle text-listening-strong",
      bar: "bg-listening",
    },
    {
      label: "Reading",
      score: "6.5",
      status: "Objective score",
      progress: "72%",
      icon: BookOpenCheck,
      tone: "bg-reading-subtle text-reading-strong",
      bar: "bg-reading",
    },
    {
      label: "Writing",
      score: "6.0",
      status: "AI estimate",
      progress: "67%",
      icon: PenLine,
      tone: "bg-writing-subtle text-writing-strong",
      bar: "bg-writing",
    },
    {
      label: "Speaking",
      score: "6.5",
      status: "AI estimate",
      progress: "72%",
      icon: Mic2,
      tone: "bg-speaking-subtle text-speaking-strong",
      bar: "bg-speaking",
    },
  ] as const;

  const previewNavigation = [
    { label: "Dashboard", icon: LayoutDashboard, active: true },
    { label: "Practice", icon: BookOpenCheck, active: false },
    { label: "Results", icon: BarChart3, active: false },
  ] as const;
  return (
    <div
      data-hero-preview
      role="img"
      aria-label="Sample PrepNova learner dashboard with illustrative progress data"
      className="pn-hero-preview-frame relative mx-auto max-w-[1180px] rounded-[22px] border border-[#dce3f0] bg-white/85 p-1.5 sm:rounded-[26px] sm:p-2"
    >
      <div className="overflow-hidden rounded-[20px] border border-[#e3e8f3] bg-[#f6f8fd]">
        <div className="flex min-h-[58px] items-center justify-between border-b border-[#e4e9f3] bg-white px-4 sm:min-h-16 sm:px-5">
          <div className="flex items-center gap-3">
            <Image
              src={prepnovaBrand.mark}
              alt=""
              width={32}
              height={32}
              className="h-8 w-8"
            />
            <div>
              <p className="text-sm font-bold tracking-[-0.02em] text-foreground">
                PrepNova
              </p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                IELTS preparation
              </p>
            </div>
          </div>
          <span className="rounded-lg border border-primary/10 bg-primary-subtle px-2.5 py-1.5 text-[11px] font-semibold text-primary sm:text-xs">
            Sample learner view
          </span>
        </div>

        <div className="grid lg:grid-cols-[190px_minmax(0,1fr)]">
          <aside className="hidden border-r border-[#e4e9f3] bg-white/70 p-4 lg:flex lg:flex-col">
            <div className="grid gap-1">
              {previewNavigation.map((item) => (
                <div
                  key={item.label}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-semibold ${
                    item.active
                      ? "bg-primary-subtle text-primary"
                      : "text-muted-foreground"
                  }`}
                >
                  <item.icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </div>
              ))}
            </div>
            <div className="mt-5 border-t border-[#e8ecf4] pt-4">
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground/70">
                IELTS skills
              </p>
              <div className="mt-2 grid gap-1">
                {["Listening", "Reading", "Writing", "Speaking"].map(
                  (label) => (
                    <div
                      key={label}
                      className="rounded-lg px-3 py-2 text-xs text-muted-foreground"
                    >
                      {label}
                    </div>
                  ),
                )}
              </div>
            </div>
            <div className="mt-auto rounded-xl border border-[#e3e8f2] bg-white p-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                Target band
              </p>
              <p className="mt-1 text-xl font-bold tracking-[-0.04em] text-foreground">
                7.5
              </p>
            </div>
          </aside>

          <div className="p-3.5 sm:p-5 lg:p-6">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-primary">
                  Your IELTS progress
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-[-0.035em] text-foreground sm:text-2xl">
                  Keep building on your baseline.
                </h2>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex">
                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-[#e3e8f2] bg-white px-3 py-2.5 sm:min-w-[142px]">
                  <CalendarDays
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-muted-foreground">
                      Exam countdown
                    </p>
                    <p className="truncate text-xs font-bold text-foreground">
                      42 days
                    </p>
                  </div>
                </div>
                <div className="flex min-w-0 items-center gap-2 rounded-xl border border-primary/15 bg-primary-subtle px-3 py-2.5 sm:min-w-[142px]">
                  <Target
                    className="h-4 w-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] text-muted-foreground">
                      Estimated overall
                    </p>
                    <p className="truncate text-xs font-bold text-foreground">
                      6.5 · target 7.5
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:grid-cols-4 sm:gap-3">
              {previewSkills.map((skill) => (
                <div
                  key={skill.label}
                  className="rounded-2xl border border-[#e3e8f2] bg-white p-3 sm:p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-lg ${skill.tone}`}
                    >
                      <skill.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-lg font-bold tracking-[-0.04em] text-foreground">
                      {skill.score}
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-bold text-foreground sm:text-sm">
                    {skill.label}
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-muted-foreground sm:text-[11px]">
                    {skill.status}
                  </p>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#edf0f6]">
                    <div
                      className={`h-full rounded-full ${skill.bar}`}
                      style={{ width: skill.progress }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-2.5 grid gap-2.5 sm:mt-3 sm:grid-cols-[1.25fr_0.75fr] sm:gap-3">
              <div className="flex items-center gap-3 rounded-2xl border border-primary/15 bg-primary-subtle p-3.5 sm:p-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-white shadow-sm">
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-primary">
                    Continue practice
                  </p>
                  <p className="mt-1 truncate text-sm font-bold text-foreground">
                    Reading · Passage 2
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    Question 18 · autosaved
                  </p>
                </div>
                <ChevronRight
                  className="h-4 w-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              </div>

              <div className="hidden rounded-2xl border border-[#e3e8f2] bg-white p-4 sm:block">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                      Recent progress
                    </p>
                    <p className="mt-1 text-sm font-bold text-foreground">
                      Reading · comparable tests
                    </p>
                  </div>
                  <LineChart
                    className="h-5 w-5 text-primary"
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-3 flex items-end gap-1.5" aria-hidden="true">
                  {["h-3", "h-5", "h-4", "h-7", "h-8", "h-10"].map(
                    (height, index) => (
                      <span
                        key={height + index}
                        className={`flex-1 rounded-sm ${height} ${index === 5 ? "bg-primary" : "bg-primary/15"}`}
                      />
                    ),
                  )}
                </div>
              </div>
            </div>

            <p className="mt-3 text-[10px] leading-4 text-muted-foreground">
              Illustrative sample data. Score labels distinguish objective
              results from AI estimates.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function TrustStrip() {
  return (
    <section className="border-b border-border bg-primary-subtle px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-7xl gap-4 text-sm text-muted-foreground sm:grid-cols-3">
        <TrustItem
          icon={ShieldCheck}
          title="Clear product limits"
          text="Independent preparation, not an official test provider."
        />
        <TrustItem
          icon={Target}
          title="Evidence-led recommendations"
          text="No invented weaknesses when your data is incomplete."
        />
        <TrustItem
          icon={FileCheck2}
          title="Saved learning history"
          text="Attempts, drafts, recordings, and review work stay connected."
        />
      </div>
    </section>
  );
}

function TrustItem({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof ShieldCheck;
  title: string;
  text: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-primary shadow-sm">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div>
        <p className="font-semibold text-foreground">{title}</p>
        <p className="mt-0.5 leading-5">{text}</p>
      </div>
    </div>
  );
}

function DiagnosticSection() {
  return (
    <section className="border-b border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
        <div>
          <p className="text-sm font-semibold text-primary">Free diagnostic</p>
          <h2 className="text-balance mt-3 text-4xl font-semibold tracking-[-0.035em] sm:text-5xl">
            Start with a useful baseline, even if you do not know your level.
          </h2>
          <p className="mt-5 text-lg leading-8 text-muted-foreground">
            A focused cross-skill diagnostic creates a saved starting point and
            shows where more evidence is needed.
          </p>
          <Button asChild size="lg" className="mt-7">
            <Link href="/tests/diagnostic" prefetch={false}>
              Take the Free Diagnostic{" "}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {[
            [
              Clock3,
              "About 25 minutes",
              "A focused baseline rather than a full exam simulation.",
            ],
            [
              BookOpenCheck,
              "Four-skill coverage",
              "Listening, Reading, Writing, and Speaking prompts where published.",
            ],
            [
              BarChart3,
              "Mixed result states",
              "Objective answers are measured; productive skills may be estimated or pending.",
            ],
            [
              ArrowRight,
              "One next action",
              "Continue with the skill that needs the most useful evidence.",
            ],
          ].map(([Icon, title, text]) => (
            <div
              key={String(title)}
              className="rounded-2xl border border-border bg-background p-5"
            >
              <Icon className="h-5 w-5 text-primary" aria-hidden="true" />
              <h3 className="mt-4 font-semibold">{String(title)}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {String(text)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function AnalyticsPreview() {
  return (
    <section className="px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto grid max-w-7xl gap-8 rounded-3xl bg-[#101828] p-6 text-white shadow-2xl sm:p-8 lg:grid-cols-[0.8fr_1.2fr] lg:p-12">
        <div className="max-w-xl self-center">
          <p className="text-sm font-semibold text-[#b9c7ff]">
            Product analytics
          </p>
          <h2 className="text-balance mt-3 text-4xl font-semibold tracking-[-0.035em]">
            See what changed and why the next task matters.
          </h2>
          <p className="mt-5 text-base leading-7 text-white/65">
            PrepNova separates measured, converted, estimated, pending, and
            insufficient-data results so progress is not overstated.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <PreviewMetric
            label="Current estimate"
            value="6.5"
            detail="AI-assisted · medium confidence"
          />
          <PreviewMetric
            label="Target"
            value="7.5"
            detail="Saved learner goal"
          />
          <PreviewMetric
            label="Recent change"
            value="+0.5"
            detail="Across comparable Reading attempts"
          />
          <PreviewMetric
            label="Priority area"
            value="Task response"
            detail="Lowest current Writing criterion"
          />
          <div className="rounded-2xl bg-white p-5 text-foreground sm:col-span-2">
            <div className="flex items-start gap-3">
              <LineChart
                className="mt-0.5 h-5 w-5 text-primary"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Recommended next action</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Rewrite one Task 2 introduction · about 15 minutes · improves
                  position clarity.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function PreviewMetric({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.07] p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-white/50">
        {label}
      </p>
      <p className="mt-3 text-3xl font-semibold">{value}</p>
      <p className="mt-2 text-xs leading-5 text-white/55">{detail}</p>
    </div>
  );
}

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 border-y border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <SectionIntro
          eyebrow="How it works"
          title="A simple loop from baseline to focused improvement."
          description="The interface keeps one decision visually dominant at each stage."
        />
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            [
              "01",
              "Take a diagnostic",
              "Create a saved baseline without needing to guess your current band.",
            ],
            [
              "02",
              "Understand the evidence",
              "Review skill results, question patterns, criteria, and confidence labels.",
            ],
            [
              "03",
              "Follow focused practice",
              "Complete one recommended task, then update the plan with new evidence.",
            ],
          ].map(([number, title, text]) => (
            <li
              key={number}
              className="relative overflow-hidden rounded-2xl border border-border bg-background p-6"
            >
              <span className="text-5xl font-semibold tracking-[-0.05em] text-primary/15">
                {number}
              </span>
              <h3 className="mt-5 text-xl font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                {text}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PricingPreview() {
  const plans = Object.entries(planCatalog);
  return (
    <section
      id="pricing"
      className="scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28"
    >
      <div className="mx-auto max-w-7xl">
        <SectionIntro
          eyebrow="Transparent pricing"
          title="Choose the feedback depth you need."
          description="The selected plan stays attached to your sign-in and checkout journey. Paid access is activated only after verified payment state."
        />
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {plans.map(([slug, plan]) => (
            <Card
              key={slug}
              className={
                plan.isPopular
                  ? "relative border-primary bg-[#101828] text-white"
                  : "relative"
              }
            >
              {plan.isPopular ? (
                <span className="absolute right-5 top-5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary">
                  Most popular
                </span>
              ) : null}
              <CardHeader className={plan.isPopular ? "pr-28" : undefined}>
                <CardTitle
                  className={plan.isPopular ? "text-white" : undefined}
                >
                  {plan.name}
                </CardTitle>
                <CardDescription
                  className={plan.isPopular ? "text-white/60" : undefined}
                >
                  {plan.description}
                </CardDescription>
                <p className="pt-3 text-4xl font-semibold tracking-[-0.04em]">
                  {formatPlanPrice(plan.priceCents, plan.currency)}
                  <span
                    className={`text-sm font-normal ${plan.isPopular ? "text-white/50" : "text-muted-foreground"}`}
                  >
                    {plan.priceCents ? " / month" : ""}
                  </span>
                </p>
              </CardHeader>
              <CardContent className="grid gap-5">
                <ul
                  className={`grid gap-3 text-sm ${plan.isPopular ? "text-white/70" : "text-muted-foreground"}`}
                >
                  {visiblePlanFeatures(plan.features).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${plan.isPopular ? "text-[#b9c7ff]" : "text-success"}`}
                        aria-hidden="true"
                      />
                      {formatPlanFeature(feature)}
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  variant={
                    plan.isPopular
                      ? "pricingContrast"
                      : slug === "free"
                        ? "outline"
                        : "default"
                  }
                  className="w-full"
                >
                  <Link
                    href={
                      slug === "free"
                        ? "/register"
                        : `/pricing?plan=${slug}#plan-${slug}`
                    }
                    prefetch={false}
                  >
                    {slug === "free" ? "Start Free" : `Choose ${plan.name}`}
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Monthly plans renew until canceled. Review billing, cancellation, and
          refund information before payment.
        </p>
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section className="border-y border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
      <div className="mx-auto max-w-4xl">
        <SectionIntro
          eyebrow="Frequently asked questions"
          title="Know how practice, estimates, and access work."
        />
        <div className="mt-10 grid gap-3">
          {faqs.slice(0, 8).map((faq) => (
            <details
              key={faq.question}
              className="group rounded-xl border border-border bg-background p-5 open:bg-white open:shadow-sm"
            >
              <summary className="cursor-pointer list-none pr-8 font-semibold marker:content-none">
                {faq.question}
              </summary>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
        <div className="mt-6 text-center">
          <Link
            href="/faq"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary"
          >
            View all questions{" "}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

function SectionIntro({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <p className="text-sm font-semibold text-primary">{eyebrow}</p>
      <h2 className="text-balance mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl lg:text-5xl">
        {title}
      </h2>
      {description ? (
        <p className="mt-5 text-base leading-7 text-muted-foreground sm:text-lg">
          {description}
        </p>
      ) : null}
    </div>
  );
}
