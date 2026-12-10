import type { Metadata } from "next";
import type { CSSProperties } from "react";
import { SPEAKING_ENABLED, visiblePlanFeatures } from "@/constants/speaking";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  Headphones,
  Mic2,
  PenLine,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatPlanFeature,
  formatPlanPrice,
  planCatalog,
} from "@/constants/billing";
import { faqs } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "Intelligent IELTS preparation",
  description: SPEAKING_ENABLED
    ? "Practise Listening, Reading, Writing, and Speaking with reliable progress tracking and actionable feedback."
    : "Practise Listening, Reading, and Writing with reliable progress tracking and actionable feedback.",
};

const skills = [
  {
    title: "Listening",
    href: "/tests/listening",
    icon: Headphones,
    tone: "bg-listening-subtle text-listening-strong",
    accent: "from-listening/25",
    detail: "Four-part audio tests in real IELTS formats.",
    soon: false,
  },
  {
    title: "Reading",
    href: "/tests/reading",
    icon: BookOpenCheck,
    tone: "bg-reading-subtle text-reading-strong",
    accent: "from-reading/25",
    detail: "Academic passages with answer explanations.",
    soon: false,
  },
  {
    title: "Writing",
    href: "/writing",
    icon: PenLine,
    tone: "bg-writing-subtle text-writing-strong",
    accent: "from-writing/25",
    detail: "Task 1 and 2 with criterion-level AI feedback.",
    soon: false,
  },
  {
    title: "Speaking",
    href: "/speaking",
    icon: Mic2,
    tone: "bg-speaking-subtle text-speaking-strong",
    accent: "from-speaking/25",
    detail: "Recorded Part 1–3 practice with transcripts.",
    soon: !SPEAKING_ENABLED,
  },
] as const;

const steps = [
  {
    number: "01",
    title: "Find your band",
    text: "A free 25-minute diagnostic sets your starting point.",
  },
  {
    number: "02",
    title: "Practise what's weak",
    text: "Real-format tests with feedback after every attempt.",
  },
  {
    number: "03",
    title: "Watch it rise",
    text: "Track trends and always get one clear next task.",
  },
] as const;

export default function Home() {
  return (
    <div className="bg-background text-foreground">
      <Hero />
      <SkillsSection />
      <HowItWorks />
      <PricingSection />
      <FaqSection />
      <FinalCta />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero                                                                */
/* ------------------------------------------------------------------ */

function Hero() {
  return (
    <section
      data-hero
      className="pn-hero-canvas relative isolate overflow-hidden px-5 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:px-8 lg:pb-24 lg:pt-20"
    >
      <div className="mx-auto grid max-w-[1200px] items-center gap-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:gap-10">
        <div className="text-center lg:text-left">
          <p className="pn-hero-enter pn-hero-enter--one inline-flex items-center gap-2 rounded-full border border-primary/15 bg-white/80 py-1 pl-1 pr-3.5 text-[13px] font-semibold text-foreground shadow-[0_4px_14px_rgba(39,57,108,0.06)] backdrop-blur">
            <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-white">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            Free diagnostic · 25 min
          </p>

          <h1 className="pn-hero-enter pn-hero-enter--two mt-6 text-[clamp(2.7rem,12vw,3.6rem)] font-bold leading-[0.98] tracking-[-0.055em] text-foreground md:text-[4.25rem] xl:text-[4.9rem]">
            Know your band.
            <br />
            <span className="pn-hero-gradient-text">Then raise it.</span>
          </h1>

          <p className="text-balance pn-hero-enter pn-hero-enter--three mx-auto mt-6 max-w-[480px] text-lg leading-8 text-muted-foreground lg:mx-0">
            Real IELTS-format practice with clear feedback and one next step.
          </p>

          <div className="pn-hero-enter pn-hero-enter--four mt-9 flex flex-col items-center gap-4 sm:flex-row sm:justify-center lg:justify-start">
            <Button
              asChild
              size="lg"
              className="group h-14 w-full rounded-2xl px-8 text-base shadow-[0_12px_30px_rgba(49,87,225,0.3)] transition-[background-color,box-shadow,transform] duration-200 ease-out hover:-translate-y-px hover:shadow-[0_16px_34px_rgba(49,87,225,0.36)] active:translate-y-0 active:scale-[0.99] sm:w-auto"
            >
              <Link href="/tests/diagnostic" prefetch={false}>
                Start free diagnostic
                <ArrowRight
                  className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </Button>
            <a
              href="#how-it-works"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-[15px] font-semibold text-foreground/80 transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              How it works
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="pn-hero-enter pn-hero-enter--three">
          <HeroVisual />
        </div>
      </div>
    </section>
  );
}

const heroBands = [
  { label: "Listening", band: 7.0, bar: "bg-listening" },
  { label: "Reading", band: 6.5, bar: "bg-reading" },
  { label: "Writing", band: 6.0, bar: "bg-writing" },
] as const;

/** Illustrative progress card: a band ring, three skill bars, two chips. */
function HeroVisual() {
  const current = 6.5;
  const target = 7.5;
  const radius = 70;
  const circumference = 2 * Math.PI * radius;
  const progress = current / 9;
  // Angle measured clockwise from 12 o'clock, to match the ring's start.
  const targetAngle = ((target / 9) * 360 - 90) * (Math.PI / 180);
  const markerX = 90 + radius * Math.cos(targetAngle);
  const markerY = 90 + radius * Math.sin(targetAngle);

  return (
    <div
      role="img"
      aria-label="Sample progress: overall band 6.5 with a target of 7.5"
      className="relative mx-auto w-full max-w-[440px] select-none"
    >
      <div
        className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(circle_at_50%_45%,rgba(99,102,241,0.28),transparent_65%)] blur-2xl"
        aria-hidden="true"
      />

      <div className="rounded-[28px] border border-white/70 bg-white/85 p-6 pb-12 shadow-[0_30px_80px_rgba(39,57,108,0.16),0_2px_6px_rgba(39,57,108,0.05)] backdrop-blur-xl sm:p-7 sm:pb-12">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-foreground">Your progress</p>
          <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-[11px] font-bold text-primary">
            Target {target.toFixed(1)}
          </span>
        </div>

        <div className="relative mx-auto mt-4 h-[180px] w-[180px]">
          <svg viewBox="0 0 180 180" className="h-full w-full">
            <defs>
              <linearGradient id="pn-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#3157e1" />
                <stop offset="100%" stopColor="#8b5cf6" />
              </linearGradient>
            </defs>
            <circle
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="#edf0f8"
              strokeWidth="14"
            />
            <circle
              className="pn-ring-progress"
              cx="90"
              cy="90"
              r={radius}
              fill="none"
              stroke="url(#pn-ring)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              transform="rotate(-90 90 90)"
              style={{ "--pn-ring-from": circumference } as CSSProperties}
            />
          </svg>
          <span
            className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-success shadow"
            style={{
              left: `${markerX / 1.8}%`,
              top: `${markerY / 1.8}%`,
            }}
            aria-hidden="true"
          />
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="text-[54px] font-bold leading-none tracking-[-0.05em] text-foreground">
                {current.toFixed(1)}
              </p>
              <p className="mt-1 text-xs font-semibold text-muted-foreground">
                Overall band
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-3">
          {heroBands.map((skill) => (
            <div key={skill.label} className="flex items-center gap-3">
              <span className="w-[68px] text-xs font-semibold text-muted-foreground">
                {skill.label}
              </span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#edf0f8]">
                <span
                  className={`pn-bar-grow block h-full rounded-full ${skill.bar}`}
                  style={{ width: `${(skill.band / 9) * 100}%` }}
                />
              </span>
              <span className="w-7 text-right text-sm font-bold text-foreground">
                {skill.band.toFixed(1)}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="pn-float absolute -right-3 top-[36%] flex items-center gap-2 rounded-2xl border border-white/80 bg-white px-3 py-2 shadow-[0_14px_30px_rgba(39,57,108,0.14)] sm:-right-8">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-success/15 text-success">
          <TrendingUp className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="text-sm font-bold text-foreground">+0.5</span>
        <span className="text-xs text-muted-foreground">this month</span>
      </div>

      <div className="pn-float pn-float--late absolute -bottom-6 -left-3 flex items-center gap-2.5 rounded-2xl bg-[#101828] px-3.5 py-2.5 text-white shadow-[0_16px_34px_rgba(16,24,40,0.28)] sm:-left-8">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/10">
          <PenLine className="h-4 w-4" aria-hidden="true" />
        </span>
        <span>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">
            Next step
          </span>
          <span className="block text-[13px] font-semibold">
            Writing Task 2 · 15 min
          </span>
        </span>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skills                                                              */
/* ------------------------------------------------------------------ */

function SkillsSection() {
  return (
    <section
      id="skills"
      className="scroll-mt-20 border-t border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-primary">IELTS skills</p>
            <h2 className="text-balance mt-2 max-w-xl text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
              One workspace for every part of the exam.
            </h2>
          </div>
          <Link
            href="/tests"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            All tests <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {skills.map((skill) => (
            <Link
              key={skill.title}
              href={skill.href}
              prefetch={false}
              className={`group relative flex flex-col overflow-hidden rounded-3xl border border-border bg-gradient-to-b ${skill.accent} to-white to-60% p-6 transition duration-200 hover:-translate-y-1 hover:shadow-[0_20px_44px_rgba(16,24,40,0.1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`}
            >
              <span
                className={`grid h-12 w-12 place-items-center rounded-2xl ${skill.tone}`}
              >
                <skill.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-8 flex items-center gap-2 text-xl font-bold tracking-[-0.02em]">
                {skill.title}
                {skill.soon ? (
                  <span className="rounded-full bg-speaking-subtle px-2 py-0.5 text-[11px] font-bold text-speaking-strong">
                    Soon
                  </span>
                ) : null}
              </h3>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {skill.detail}
              </p>
              <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-foreground transition-colors group-hover:text-primary">
                {skill.soon ? "See what's coming" : "Practise"}
                <ArrowRight
                  className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* How it works                                                        */
/* ------------------------------------------------------------------ */

function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-20 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="relative mx-auto max-w-[1240px] overflow-hidden rounded-[32px] bg-[#0d1530] px-6 py-16 text-white sm:px-10 lg:px-16 lg:py-20">
        <div
          className="absolute -left-24 -top-32 h-80 w-80 rounded-full bg-primary/40 blur-[90px]"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-40 right-0 h-80 w-80 rounded-full bg-[#8b5cf6]/30 blur-[90px]"
          aria-hidden="true"
        />

        <div className="relative">
          <p className="text-sm font-semibold text-[#a9b8ff]">How it works</p>
          <h2 className="text-balance mt-2 max-w-xl text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
            Three steps. No guesswork.
          </h2>

          <ol className="mt-12 grid gap-8 md:grid-cols-3 md:gap-6">
            {steps.map((step, index) => (
              <li key={step.number} className="relative">
                <div className="flex items-center gap-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/[0.06] text-sm font-bold text-white">
                    {step.number}
                  </span>
                  {index < steps.length - 1 ? (
                    <span
                      className="hidden h-px flex-1 bg-gradient-to-r from-white/25 to-transparent md:block"
                      aria-hidden="true"
                    />
                  ) : null}
                </div>
                <h3 className="mt-5 text-xl font-bold">{step.title}</h3>
                <p className="mt-2 max-w-xs text-[15px] leading-6 text-white/60">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>

          <Button
            asChild
            variant="pricingContrast"
            size="lg"
            className="mt-12 h-12 rounded-xl px-6"
          >
            <Link href="/tests/diagnostic" prefetch={false}>
              Take the diagnostic
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Pricing                                                             */
/* ------------------------------------------------------------------ */

function PricingSection() {
  const plans = Object.entries(planCatalog);
  return (
    <section
      id="pricing"
      className="scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
    >
      <div className="mx-auto max-w-[1200px]">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-semibold text-primary">Pricing</p>
          <h2 className="text-balance mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
            Start free. Upgrade when you need more.
          </h2>
        </div>

        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {plans.map(([slug, plan]) => {
            const popular = plan.isPopular;
            return (
              <div
                key={slug}
                className={`relative flex flex-col rounded-3xl p-7 ${
                  popular
                    ? "bg-gradient-to-b from-primary to-[#4338ca] text-white shadow-[0_24px_60px_rgba(49,87,225,0.35)] lg:-my-3 lg:py-10"
                    : "border border-border bg-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-lg font-bold">{plan.name}</p>
                  {popular ? (
                    <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-semibold">
                      Most popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-5 text-[2.6rem] font-bold leading-none tracking-[-0.04em]">
                  {formatPlanPrice(plan.priceCents, plan.currency)}
                  <span
                    className={`text-sm font-medium tracking-normal ${popular ? "text-white/60" : "text-muted-foreground"}`}
                  >
                    {plan.priceCents ? " / month" : ""}
                  </span>
                </p>
                <p
                  className={`mt-3 text-sm leading-6 ${popular ? "text-white/70" : "text-muted-foreground"}`}
                >
                  {plan.description}
                </p>
                <ul
                  className={`mt-6 grid flex-1 content-start gap-3 text-sm ${popular ? "text-white/85" : "text-foreground/80"}`}
                >
                  {visiblePlanFeatures(plan.features).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${popular ? "text-white" : "text-success"}`}
                        aria-hidden="true"
                      />
                      {formatPlanFeature(feature)}
                    </li>
                  ))}
                </ul>
                <Button
                  asChild
                  variant={
                    popular
                      ? "pricingContrast"
                      : slug === "free"
                        ? "outline"
                        : "default"
                  }
                  className="mt-8 h-12 w-full rounded-xl"
                >
                  <Link
                    href={
                      slug === "free"
                        ? "/register"
                        : `/pricing?plan=${slug}#plan-${slug}`
                    }
                    prefetch={false}
                  >
                    {slug === "free" ? "Start free" : `Choose ${plan.name}`}
                  </Link>
                </Button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* FAQ                                                                 */
/* ------------------------------------------------------------------ */

function FaqSection() {
  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-border bg-white px-4 py-20 sm:px-6 lg:px-8 lg:py-24"
    >
      <div className="mx-auto grid max-w-[1200px] gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
        <div>
          <p className="text-sm font-semibold text-primary">FAQ</p>
          <h2 className="text-balance mt-2 text-3xl font-bold tracking-[-0.04em] sm:text-[2.6rem] sm:leading-[1.1]">
            Questions, answered.
          </h2>
          <Link
            href="/faq"
            prefetch={false}
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            View all questions
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="divide-y divide-border border-y border-border">
          {faqs.slice(0, 5).map((faq) => (
            <details key={faq.question} className="group py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[17px] font-semibold marker:content-none [&::-webkit-details-marker]:hidden">
                {faq.question}
                <Plus
                  className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-3 max-w-2xl text-[15px] leading-7 text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Final call to action                                                */
/* ------------------------------------------------------------------ */

function FinalCta() {
  return (
    <section className="px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-3xl text-center">
        <h2 className="text-balance text-3xl font-bold tracking-[-0.04em] sm:text-5xl">
          Ready to find your{" "}
          <span className="pn-hero-gradient-text">starting band</span>?
        </h2>
        <Button
          asChild
          size="lg"
          className="mt-8 h-14 rounded-2xl px-8 text-base shadow-[0_12px_30px_rgba(49,87,225,0.3)]"
        >
          <Link href="/tests/diagnostic" prefetch={false}>
            Start free diagnostic
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
