import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  CircleCheck,
  Download,
  Lightbulb,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";
import { SPEAKING_ENABLED } from "@/constants/speaking";

type MockResultViewProps = {
  title: string;
  modeLabel: string;
  result: {
    attemptId: string;
    bandScore: number | null;
    listeningScore: number | null;
    readingScore: number | null;
    writingScore: number | null;
    speakingScore: number | null;
    totalScore: number | null;
    summary: string | null;
    strongAreas: string[];
    weakAreas: string[];
    recommendations: string[];
  };
  retakeHref: string;
  dashboardHref?: string;
  downloadHref?: string;
  showUpgradeCta?: boolean;
};

export function MockResultView({
  title,
  modeLabel,
  result,
  retakeHref,
  dashboardHref = "/dashboard",
  downloadHref,
  showUpgradeCta = false,
}: MockResultViewProps) {
  const skills = [
    { label: "Listening", value: result.listeningScore, bar: "from-sky-400 to-cyan-300" },
    { label: "Reading", value: result.readingScore, bar: "from-emerald-400 to-teal-300" },
    { label: "Writing", value: result.writingScore, bar: "from-amber-400 to-orange-300" },
    // Speaking is paused: hide its row unless an older attempt has a score.
    ...(SPEAKING_ENABLED || result.speakingScore != null
      ? [{ label: "Speaking", value: result.speakingScore, bar: "from-fuchsia-400 to-pink-300" }]
      : []),
  ];

  return (
    <div className="relative min-h-screen">
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={dashboardHref}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-primary/30"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Dashboard
          </Link>
          {downloadHref ? (
            <Link
              href={downloadHref}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground hover:border-primary/30"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download report
            </Link>
          ) : null}
        </div>

        <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8">
          <div className="relative grid gap-8 lg:grid-cols-[auto_1fr] lg:items-center">
            <BandRing value={result.bandScore} />
            <div>
              <span className="inline-flex rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
                {modeLabel}
              </span>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-4xl">{title}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-white/70">
                {result.summary ??
                  "Your estimated IELTS practice result has been saved to your dashboard."}
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                {skills.map((skill) => (
                  <div
                    key={skill.label}
                    className="flex flex-col-reverse rounded-2xl border border-white/12 bg-white/[0.07] p-4"
                  >
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${skill.bar}`}
                        style={{ width: `${bandPercent(skill.value)}%` }}
                      />
                    </div>
                    <div className="flex items-baseline justify-between">
                      <span className="text-sm font-medium text-white/70">{skill.label}</span>
                      <span className="text-xl font-bold tabular-nums text-white">{formatBand(skill.value)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href={retakeHref}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Retake
                </Link>
                <Link
                  href="/progress"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  View progress
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <InsightCard
            title="Strong areas"
            icon={CircleCheck}
            tone="bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
            items={result.strongAreas}
            empty="No strong areas yet."
          />
          <InsightCard
            title="Weak areas"
            icon={CircleAlert}
            tone="bg-amber-500/15 text-amber-600 dark:text-amber-400"
            items={result.weakAreas}
            empty="No weak areas detected."
          />
          <InsightCard
            title="Recommended plan update"
            icon={Lightbulb}
            tone="bg-primary/10 text-primary"
            items={result.recommendations}
            empty="Complete more work to receive recommendations."
          />
        </section>

        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-primary via-[#4f46e5] to-[#7c3aed] p-6 text-white sm:p-7">
          <div className="grid gap-5 lg:grid-cols-[1fr_auto] lg:items-center">
            <div>
              <h2 className="text-xl font-bold">Your dashboard is updated</h2>
              <p className="mt-1.5 max-w-2xl text-sm leading-6 text-white/80">
                This result now feeds your progress cards, weak-area detection, and study-plan
                recommendations.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/study-plan"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-white px-5 text-sm font-bold text-[#0d1530] hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
              >
                Update study plan
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              {showUpgradeCta ? (
                <Link
                  href="/pricing?required=fullMockTests"
                  className="inline-flex min-h-11 items-center rounded-xl border border-white/30 px-5 text-sm font-semibold text-white hover:bg-white/10"
                >
                  Upgrade for full skills practice
                </Link>
              ) : null}
            </div>
          </div>
        </section>

        <p className="text-center text-xs text-muted-foreground">
          This is an estimated AI-generated score for practice purposes only. It is not an official
          IELTS score.
        </p>
      </main>
    </div>
  );
}

function BandRing({ value }: { value: number | null }) {
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - bandPercent(value) / 100);
  return (
    <div className="relative mx-auto h-44 w-44">
      <svg viewBox="0 0 160 160" className="h-full w-full -rotate-90" aria-hidden="true">
        <defs>
          <linearGradient id="mock-band-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#c4b5fd" />
          </linearGradient>
        </defs>
        <circle cx="80" cy="80" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="12" />
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="url(#mock-band-ring)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-bold tabular-nums text-white">{formatBand(value)}</span>
        <span className="text-xs font-semibold uppercase tracking-[0.12em] text-white/60">Overall</span>
      </div>
    </div>
  );
}

function InsightCard({
  title,
  icon: Icon,
  tone,
  items,
  empty,
}: {
  title: string;
  icon: LucideIcon;
  tone: string;
  items: string[];
  empty: string;
}) {
  return (
    <article className="surface-card rounded-3xl border p-5">
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-2xl ${tone}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <h2 className="font-bold text-foreground">{title}</h2>
      </div>
      <div className="mt-4 grid gap-2">
        {items.length ? (
          items.map((item) => (
            <p key={item} className="rounded-2xl bg-muted/40 p-3 text-sm leading-6 text-foreground">
              {item}
            </p>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-3 text-sm text-muted-foreground">
            {empty}
          </p>
        )}
      </div>
    </article>
  );
}

function bandPercent(value: number | null) {
  return typeof value === "number" ? Math.max(0, Math.min(100, (value / 9) * 100)) : 0;
}

function formatBand(value: number | null) {
  return typeof value === "number" ? value.toFixed(1) : "-";
}
