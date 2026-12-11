import Link from "next/link";
import {
  PrepNovaSkillIcon,
} from "@/components/prepnova/prepnova-assets";
import { formatBand } from "@/lib/format";
import type { FullMockProgress, FullMockStage } from "@/lib/full-mock-plan";

/** Listening, Reading, Writing and overall bands of a full mock, with how each was worked out. */
export function BandSummary({ progress }: { progress: FullMockProgress }) {
  const { bands, raw } = progress;
  const task1 =
    progress.steps.find((step) => step.key === "W1")?.band ?? null;
  const task2 =
    progress.steps.find((step) => step.key === "W2")?.band ?? null;
  if (
    bands.listening == null &&
    bands.reading == null &&
    task1 == null &&
    task2 == null
  ) {
    return null;
  }

  const writingMean =
    task1 != null && task2 != null ? (task1 + task2 * 2) / 3 : null;
  const rows = [
    {
      label: "Listening",
      band: bands.listening,
      detail: raw.listening
        ? `${raw.listening.correct}/${raw.listening.total} correct`
        : "Not finished yet",
    },
    {
      label: "Reading",
      band: bands.reading,
      detail: raw.reading
        ? `${raw.reading.correct}/${raw.reading.total} correct`
        : "Not finished yet",
    },
    {
      label: "Writing",
      band: bands.writing,
      detail:
        writingMean != null
          ? `(Task 1 ${task1!.toFixed(1)} + 2 × Task 2 ${task2!.toFixed(1)}) ÷ 3 = ${
              Math.round(writingMean * 100) / 100
            }`
          : `Task 1 ${task1 != null ? task1.toFixed(1) : "—"} · Task 2 ${
              task2 != null ? task2.toFixed(1) : "—"
            } · Task 2 counts double`,
    },
  ];
  const available = rows
    .map((row) => row.band)
    .filter((band): band is number => band != null);

  if (progress.scope !== "FULL") {
    // A one-section mock: its band, then how each part went.
    const section = rows.find(
      (row) => row.label.toUpperCase() === progress.scope,
    )!;
    const unit = progress.scope === "LISTENING" ? "Part" : "Passage";
    const parts = progress.steps.filter((step) => step.skill === progress.scope);
    return (
      <section
        className="glass-panel rounded-3xl border p-5 sm:p-6"
        aria-labelledby="mock-bands-title"
      >
        <h2 id="mock-bands-title" className="text-lg font-bold">
          Band breakdown
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
            <dt className="text-sm font-semibold text-primary">
              {section.label} band
            </dt>
            <dd className="mt-1 text-3xl font-bold tracking-tight text-primary">
              {section.band != null ? formatBand(section.band) : "—"}
            </dd>
            <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">
              {section.detail}
            </p>
          </div>
          {parts.map((step, index) => (
            <div
              key={step.key}
              className="rounded-2xl border border-border bg-card p-4"
            >
              <dt className="text-sm font-semibold text-muted-foreground">
                {unit} {index + 1}
              </dt>
              <dd className="mt-1 text-3xl font-bold tracking-tight tabular-nums">
                {step.correct != null ? `${step.correct}/${step.total ?? 0}` : "—"}
              </dd>
              <p className="mt-2 truncate text-[11px] leading-5 text-muted-foreground">
                {step.title}
              </p>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          The band comes from your total correct answers out of 40, converted
          the same way as the real {section.label} paper.
        </p>
      </section>
    );
  }

  return (
    <section
      className="glass-panel rounded-3xl border p-5 sm:p-6"
      aria-labelledby="mock-bands-title"
    >
      <h2 id="mock-bands-title" className="text-lg font-bold">
        Band breakdown
      </h2>
      <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map((row) => (
          <div
            key={row.label}
            className="rounded-2xl border border-border bg-card p-4"
          >
            <dt className="text-sm font-semibold text-muted-foreground">
              {row.label}
            </dt>
            <dd className="mt-1 text-3xl font-bold tracking-tight">
              {row.band != null ? formatBand(row.band) : "—"}
            </dd>
            <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">
              {row.detail}
            </p>
          </div>
        ))}
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
          <dt className="text-sm font-semibold text-primary">Overall</dt>
          <dd className="mt-1 text-3xl font-bold tracking-tight text-primary">
            {bands.overall != null ? formatBand(bands.overall) : "—"}
          </dd>
          <p className="mt-2 font-mono text-[11px] leading-5 text-muted-foreground">
            {available.length === 3
              ? `(${available.map((band) => band.toFixed(1)).join(" + ")}) ÷ 3 = ${
                  Math.round(
                    (available.reduce((sum, band) => sum + band, 0) / 3) * 100,
                  ) / 100
                }`
              : "Mean of Listening, Reading and Writing"}
          </p>
        </div>
      </dl>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Bands are rounded the IELTS way: .25 goes up to .5 and .75 up to the
        next whole band. Speaking is not part of this mock yet.
      </p>
    </section>
  );
}

/** A finished mock section with its score and per-part review links. */
export function DoneRow({ stage }: { stage: FullMockStage }) {
  const icon = stage.skill.toLowerCase() as "listening" | "reading" | "writing";
  const score = [
    stage.band != null ? `Band ${formatBand(stage.band)}` : null,
    stage.correct != null && stage.total
      ? `${stage.correct}/${stage.total}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5 first:pt-0 last:pb-0">
      <PrepNovaSkillIcon name={icon} className="h-8 w-8 shrink-0" />
      <span className="min-w-0 flex-1 text-sm font-bold">{stage.label}</span>
      <span className="text-sm font-semibold text-emerald-700 dark:text-emerald-300">
        {score || "Submitted"}
      </span>
      {stage.reviews.length ? (
        <span className="flex flex-wrap gap-1.5">
          {stage.reviews.map((review) => (
            <Link
              key={review.href}
              href={review.href}
              className="inline-flex min-h-8 items-center rounded-lg border border-border bg-card px-2.5 text-xs font-semibold transition hover:border-primary/40 hover:text-primary"
            >
              {stage.reviews.length > 1 ? review.label : "Review"}
            </Link>
          ))}
        </span>
      ) : null}
    </li>
  );
}
