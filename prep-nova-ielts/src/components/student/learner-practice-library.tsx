"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { buttonVariants } from "@/components/ui/button";
import {
  PrepNovaIcon,
  PrepNovaSkillIcon,
  PrepNovaStateIllustration,
  type PrepNovaSkillIconName,
} from "@/components/prepnova/prepnova-assets";
import {
  DifficultyBadge,
  EntitlementBadge,
  SkillBadge,
  StatusBadge,
} from "@/components/student/learner-badges";
import type {
  LearnerLibraryData,
  LearnerLibraryDifficulty,
  LearnerLibraryItem,
  LearnerLibrarySkill,
  LearnerLibraryStatus,
} from "@/lib/learner-library";
import { cn } from "@/lib/utils";

type PracticeLibraryProps = {
  items: LearnerLibraryItem[];
  stats?: LearnerLibraryData["stats"];
  skill?: LearnerLibrarySkill;
  searchPlaceholder?: string;
  summary?: ReactNode;
};

const skills: LearnerLibrarySkill[] = [
  "Listening",
  "Reading",
  "Writing",
  ...(SPEAKING_ENABLED ? (["Speaking"] as const) : []),
  "All skills",
];
const difficulties: Array<"All" | LearnerLibraryDifficulty> = [
  "All",
  "Beginner",
  "Intermediate",
  "Advanced",
  "Mixed",
];
const statuses: Array<"All" | LearnerLibraryStatus> = [
  "All",
  "not-started",
  "in-progress",
  "completed",
  "evaluated",
  "locked",
];

const skillStyle = {
  Listening: {
    skillIcon: "listening" as PrepNovaSkillIconName,
    iconClass: "bg-listening-subtle text-listening-strong",
    buttonVariant: "skillListening" as const,
    cardClass: "skill-card--listening",
  },
  Reading: {
    skillIcon: "reading" as PrepNovaSkillIconName,
    iconClass: "bg-reading-subtle text-reading-strong",
    buttonVariant: "skillReading" as const,
    cardClass: "skill-card--reading",
  },
  Writing: {
    skillIcon: "writing" as PrepNovaSkillIconName,
    iconClass: "bg-writing-subtle text-writing-strong",
    buttonVariant: "skillWriting" as const,
    cardClass: "skill-card--writing",
  },
  Speaking: {
    skillIcon: "speaking" as PrepNovaSkillIconName,
    iconClass: "bg-speaking-subtle text-speaking-strong",
    buttonVariant: "skillSpeaking" as const,
    cardClass: "skill-card--speaking",
  },
  "All skills": {
    skillIcon: "full-mock" as PrepNovaSkillIconName,
    iconClass: "bg-primary-subtle text-primary",
    buttonVariant: "skillMock" as const,
    cardClass: "skill-card--mock",
  },
} as const;

export function LibrarySummaryCards({
  data,
  skill,
}: {
  data: LearnerLibraryData;
  skill?: LearnerLibrarySkill;
}) {
  const items = skill
    ? data.items.filter((item) => item.skill === skill)
    : data.items;
  const scores = items.flatMap((item) =>
    item.score == null ? [] : [item.score],
  );
  const average = scores.length
    ? scores.reduce((sum, value) => sum + value, 0) / scores.length
    : null;
  const completed = items.filter(
    (item) => item.status === "completed" || item.status === "evaluated",
  ).length;
  const nextItem =
    items.find((item) => item.status === "in-progress") ??
    items.find((item) => item.status === "not-started") ??
    items.find((item) => item.status !== "locked") ??
    null;

  if (skill) {
    const visual = skillStyle[skill];
    return (
      <section
        className="library-focus glass-panel grid gap-5 rounded-[22px] border p-5 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-6"
        aria-label={`${skill} next action and summary`}
      >
        <span
          className={`skill-icon-tile flex h-16 w-16 items-center justify-center rounded-[20px] ${visual.iconClass}`}
        >
          <PrepNovaSkillIcon
            name={visual.skillIcon}
            className="h-14 w-14"
            priority
          />
        </span>
        <div className="relative z-10 min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-primary">
            {nextItem?.status === "in-progress"
              ? "Continue your practice"
              : `${skill} focus`}
          </p>
          <h2 className="mt-1 text-lg font-bold text-foreground">
            {nextItem?.title ?? `No published ${skill.toLowerCase()} activity`}
          </h2>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground">
            <span>
              <strong className="text-foreground">{items.length}</strong>{" "}
              available
            </span>
            <span>
              <strong className="text-foreground">{completed}</strong> completed
            </span>
            <span>
              <strong className="text-foreground">
                {average == null ? "—" : average.toFixed(1)}
              </strong>{" "}
              score average
            </span>
          </div>
        </div>
        {nextItem ? (
          <Link
            href={nextItem.href}
            prefetch={false}
            className={cn(
              buttonVariants({
                variant: visual.buttonVariant,
                size: "default",
              }),
              "relative z-10 min-h-11 whitespace-nowrap",
            )}
          >
            {nextItem.actionLabel}
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        ) : null}
      </section>
    );
  }

  return (
    <section className="grid gap-3 lg:grid-cols-3" aria-label="Skill focus">
      {(["Listening", "Reading", "Writing"] as const).map((focusSkill) => (
        <SkillFocusCard
          key={focusSkill}
          skill={focusSkill}
          items={items.filter((item) => item.skill === focusSkill)}
        />
      ))}
    </section>
  );
}

function SkillFocusCard({
  skill,
  items,
}: {
  skill: "Listening" | "Reading" | "Writing";
  items: LearnerLibraryItem[];
}) {
  const visual = skillStyle[skill];
  const current =
    items.find((item) => item.status === "in-progress") ??
    items.find((item) => item.status === "not-started") ??
    items.find((item) => item.status !== "locked") ??
    null;
  const completed = items.filter(
    (item) => item.status === "completed" || item.status === "evaluated",
  ).length;
  const scores = items.flatMap((item) =>
    item.score == null ? [] : [item.score],
  );
  const average = scores.length
    ? scores.reduce((total, score) => total + score, 0) / scores.length
    : null;

  return (
    <article
      className={`glass-card ${visual.cardClass} flex min-w-0 flex-col rounded-[18px] border p-4`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`skill-icon-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${visual.iconClass}`}
        >
          <PrepNovaSkillIcon name={visual.skillIcon} className="h-8 w-8" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
            Focus
          </p>
          <h2 className="text-sm font-bold text-foreground">{skill}</h2>
        </div>
      </div>

      <h3 className="mt-3 line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-foreground">
        {current?.title ?? "No activities yet"}
      </h3>

      <dl className="mt-3 grid grid-cols-3 gap-2 border-y border-border/60 py-3 text-center">
        <div>
          <dt className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            Available
          </dt>
          <dd className="mt-0.5 text-sm font-bold text-foreground">
            {items.length}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            Completed
          </dt>
          <dd className="mt-0.5 text-sm font-bold text-foreground">
            {completed}
          </dd>
        </div>
        <div>
          <dt className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">
            Average score
          </dt>
          <dd className="mt-0.5 text-sm font-bold text-foreground">
            {average == null ? "—" : average.toFixed(1)}
          </dd>
        </div>
      </dl>

      <div className="mt-3 flex min-h-11 items-center">
        {current ? (
          <Link
            href={current.href}
            prefetch={false}
            className={cn(
              buttonVariants({ variant: visual.buttonVariant, size: "sm" }),
              "min-h-10 w-full",
            )}
          >
            {current.status === "in-progress" ? "Continue" : "Start task"}
            <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <span className="inline-flex min-h-9 items-center rounded-lg bg-muted px-3 text-[11px] font-semibold text-muted-foreground">
            Coming soon
          </span>
        )}
      </div>
    </article>
  );
}

export function LearnerPracticeLibrary({
  items,
  stats,
  skill,
  searchPlaceholder,
  summary,
}: PracticeLibraryProps) {
  const [query, setQuery] = useState("");
  const [activeSkill, setActiveSkill] = useState<LearnerLibrarySkill | "All">(
    skill ?? "All",
  );
  const [category, setCategory] = useState("All");
  const [difficulty, setDifficulty] = useState<
    "All" | LearnerLibraryDifficulty
  >("All");
  const [status, setStatus] = useState<"All" | LearnerLibraryStatus>("All");
  const [visible, setVisible] = useState(8);

  const categories = useMemo(() => {
    const source = skill ? items.filter((item) => item.skill === skill) : items;
    return [
      "All",
      ...Array.from(new Set(source.map((item) => item.category)))
        .filter(Boolean)
        .slice(0, 6),
    ];
  }, [items, skill]);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return items.filter((item) => {
      const search =
        `${item.title} ${item.description ?? ""} ${item.category} ${item.tags.join(" ")}`.toLowerCase();
      return (
        (!skill || item.skill === skill) &&
        (activeSkill === "All" || item.skill === activeSkill) &&
        (category === "All" || item.category === category) &&
        (difficulty === "All" || item.difficulty === difficulty) &&
        (status === "All" || item.status === status) &&
        (!term || search.includes(term))
      );
    });
  }, [activeSkill, category, difficulty, items, query, skill, status]);

  const changeFilter = (action: () => void) => {
    action();
    setVisible(8);
  };
  const hasFilters =
    Boolean(query) ||
    activeSkill !== (skill ?? "All") ||
    category !== "All" ||
    difficulty !== "All" ||
    status !== "All";

  const resetFilters = () => {
    setQuery("");
    setActiveSkill(skill ?? "All");
    setCategory("All");
    setDifficulty("All");
    setStatus("All");
    setVisible(8);
  };

  return (
    <section className="grid gap-5" aria-labelledby="practice-library-title">
      <h2 id="practice-library-title" className="sr-only">
        Practice sets
      </h2>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-lg font-bold text-foreground">
            Available practice
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Only published activities from the PrepNova content library are
            shown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-muted-foreground">
          {stats ? (
            <>
              <span>{stats.total} available</span>
              <span>{stats.inProgress} in progress</span>
              <span>{stats.completed} completed</span>
            </>
          ) : null}
          <span>
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>
        </div>
      </div>

      {summary}

      <div className="library-toolbar glass-panel grid gap-3 rounded-[20px] border p-3 sm:p-4">
        <label className="relative">
          <span className="sr-only">Search practice sets</span>
          <PrepNovaIcon
            name="search"
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <input
            type="search"
            value={query}
            onChange={(event) =>
              changeFilter(() => setQuery(event.target.value.slice(0, 100)))
            }
            placeholder={
              searchPlaceholder ??
              `Search ${skill?.toLowerCase() ?? "tests"}...`
            }
            className="min-h-12 w-full rounded-xl border border-input pl-10 pr-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
          />
        </label>

        <div className="grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_9rem_9rem_auto] lg:items-center">
          <div
            className="segmented-track flex min-w-0 max-w-full gap-1 overflow-x-auto rounded-xl p-1 scrollbar-thin"
            aria-label={skill ? `${skill} categories` : "Skills"}
          >
            {(skill ? categories : ["All", ...skills]).map((value) => {
              const active = skill ? category === value : activeSkill === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() =>
                    changeFilter(() =>
                      skill
                        ? setCategory(value)
                        : setActiveSkill(value as LearnerLibrarySkill | "All"),
                    )
                  }
                  aria-pressed={active}
                  className="segmented-option min-h-11 shrink-0 rounded-lg px-4 text-xs font-semibold text-muted-foreground transition hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring xl:min-h-10"
                >
                  {value === "All skills" ? "All-skill tests" : value}
                </button>
              );
            })}
          </div>
          <FilterSelect
            label="Level"
            value={difficulty}
            options={difficulties}
            onChange={(value) =>
              changeFilter(() => setDifficulty(value as typeof difficulty))
            }
          />
          <FilterSelect
            label="Status"
            value={status}
            options={statuses}
            format={formatStatus}
            onChange={(value) =>
              changeFilter(() => setStatus(value as typeof status))
            }
          />
          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasFilters}
            className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold text-primary hover:bg-primary-subtle disabled:pointer-events-none disabled:opacity-35"
          >
            <PrepNovaIcon name="refresh" className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      <p className="sr-only" role="status">
        {filtered.length} activities match your filters.
      </p>

      {filtered.length ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.slice(0, visible).map((item) => (
            <PracticeCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <div className="glass-panel rounded-2xl border border-dashed p-8 text-center">
          <PrepNovaStateIllustration
            name={hasFilters ? "no-search-results" : "empty-tests"}
            className="mx-auto h-36 w-auto"
          />
          <h3 className="mt-3 text-sm font-bold">
            {hasFilters
              ? "No published activities match"
              : "No published activities yet"}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasFilters
              ? "Clear or broaden your filters to see available content."
              : "Published IELTS practice will appear here when it becomes available."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 min-h-11 rounded-lg border border-border px-4 text-sm font-bold text-primary"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      )}

      {visible < filtered.length ? (
        <button
          type="button"
          onClick={() => setVisible((value) => value + 8)}
          className="glass-control mx-auto min-h-11 rounded-lg border border-primary/30 px-8 text-sm font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Load more sets
        </button>
      ) : null}
    </section>
  );
}

function PracticeCard({ item }: { item: LearnerLibraryItem }) {
  const styles = skillStyle[item.skill];
  const skillIcon = item.kind === "diagnostic" ? "results" : styles.skillIcon;
  return (
    <article
      className={`glass-card glass-card-interactive ${styles.cardClass} group flex min-h-[16.25rem] flex-col rounded-[20px] border`}
    >
      <div className="p-5 pb-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <SkillBadge skill={item.skill} />
          {item.isPremium ? <EntitlementBadge entitlement="Premium" /> : null}
        </div>
        <div className="flex min-w-0 items-center gap-3.5">
          <span
            className={`skill-icon-tile flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl ${styles.iconClass}`}
          >
            <PrepNovaSkillIcon name={skillIcon} className="h-12 w-12" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="line-clamp-2 text-[0.93rem] font-bold leading-5 text-foreground">
              {item.title}
            </h3>
            <div className="mt-1 flex min-w-0 items-center gap-1.5">
              <p className="line-clamp-1 min-w-0 text-xs font-medium text-muted-foreground">
                {item.category}
              </p>
              <DifficultyBadge
                difficulty={item.difficulty}
                className="min-h-5 shrink-0 py-0.5"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-auto">
        {item.progressPercent != null ? (
          <div
            className="px-5 pb-3"
            aria-label={`${item.progressPercent}% complete`}
          >
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold text-muted-foreground">
              <span>Progress</span>
              <span>{item.progressPercent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{
                  width: `${Math.min(Math.max(item.progressPercent, 0), 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-5 pb-4 text-[11px] font-medium text-muted-foreground">
          {item.questionCount != null ? (
            <span className="inline-flex items-center gap-1">
              <PrepNovaIcon name="all-tests" className="h-3.5 w-3.5" />
              {item.questionCount}{" "}
              {item.kind === "writing"
                ? "task"
                : item.kind === "speaking"
                  ? "prompt"
                  : "questions"}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1">
            <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
            {item.durationMinutes} min
          </span>
          {item.score != null ? (
            <span className="inline-flex items-center gap-1 font-bold text-foreground">
              <PrepNovaIcon
                name="results"
                className="h-3.5 w-3.5 text-primary"
              />{" "}
              Band {item.score.toFixed(1)}
            </span>
          ) : null}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border/55 px-5 py-3.5">
          <StatusBadge status={item.status} className="px-1.5 text-[10px]" />
          <Link
            href={item.href}
            prefetch={false}
            className={cn(
              buttonVariants({ variant: styles.buttonVariant, size: "sm" }),
              "min-h-11 shrink-0 whitespace-nowrap px-2.5 text-[11px] xl:min-h-10",
            )}
          >
            {item.actionLabel}
            <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
  format = (value) => value,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  format?: (value: string) => string;
}) {
  return (
    <label className="relative">
      <span className="pointer-events-none absolute left-3 top-1.5 text-[9px] font-semibold text-muted-foreground">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-input px-3 pb-1 pt-4 text-xs font-semibold outline-none focus:border-primary focus:ring-4 focus:ring-primary/10"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {format(option)}
          </option>
        ))}
      </select>
    </label>
  );
}

function formatStatus(value: string) {
  if (value === "All") return value;
  return value
    .split("-")
    .map((part) => `${part.charAt(0).toUpperCase()}${part.slice(1)}`)
    .join(" ");
}
