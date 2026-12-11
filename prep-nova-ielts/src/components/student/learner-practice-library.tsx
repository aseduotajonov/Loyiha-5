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
  EntitlementBadge,
  StatusBadge,
} from "@/components/student/learner-badges";
import type {
  LearnerLibraryData,
  LearnerLibraryItem,
  LearnerLibrarySkill,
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

const skillStyle = {
  Listening: {
    skillIcon: "listening" as PrepNovaSkillIconName,
    iconClass: "bg-listening-subtle text-listening-strong",
    buttonVariant: "skillListening" as const,
    cardClass: "skill-card--listening",
    softButton: "bg-listening-subtle text-listening-strong",
    bar: "from-listening to-listening/60",
    tone: "pn-tone-sky",
  },
  Reading: {
    skillIcon: "reading" as PrepNovaSkillIconName,
    iconClass: "bg-reading-subtle text-reading-strong",
    buttonVariant: "skillReading" as const,
    cardClass: "skill-card--reading",
    softButton: "bg-reading-subtle text-reading-strong",
    bar: "from-reading to-reading/60",
    tone: "pn-tone-emerald",
  },
  Writing: {
    skillIcon: "writing" as PrepNovaSkillIconName,
    iconClass: "bg-writing-subtle text-writing-strong",
    buttonVariant: "skillWriting" as const,
    cardClass: "skill-card--writing",
    softButton: "bg-writing-subtle text-writing-strong",
    bar: "from-writing to-writing/60",
    tone: "pn-tone-orange",
  },
  Speaking: {
    skillIcon: "speaking" as PrepNovaSkillIconName,
    iconClass: "bg-speaking-subtle text-speaking-strong",
    buttonVariant: "skillSpeaking" as const,
    cardClass: "skill-card--speaking",
    softButton: "bg-speaking-subtle text-speaking-strong",
    bar: "from-speaking to-speaking/60",
    tone: "pn-tone-pink",
  },
  "All skills": {
    skillIcon: "full-mock" as PrepNovaSkillIconName,
    iconClass: "bg-primary-subtle text-primary",
    buttonVariant: "skillMock" as const,
    cardClass: "skill-card--mock",
    softButton: "bg-primary-subtle text-primary",
    bar: "from-primary to-[#8b5cf6]",
    tone: "",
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
        className={`pn-learner-hero ${visual.tone} grid gap-5 rounded-[28px] p-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-8`}
        aria-label={`${skill} next action and summary`}
      >
        <span className="flex h-[72px] w-[72px] items-center justify-center rounded-3xl bg-surface">
          <PrepNovaSkillIcon
            name={visual.skillIcon}
            className="h-14 w-14"
            priority
          />
        </span>
        <div className="relative z-10 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#a5b4fc]">
            {nextItem?.status === "in-progress"
              ? "Continue your practice"
              : `${skill} focus`}
          </p>
          <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
            {nextItem?.title ?? `No published ${skill.toLowerCase()} activity`}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2 text-xs text-white/70">
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              <strong className="text-white">{items.length}</strong> available
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              <strong className="text-white">{completed}</strong> completed
            </span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">
              <strong className="text-white">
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
            className="relative z-10 inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
          >
            {nextItem.actionLabel}
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Link>
        ) : null}
      </section>
    );
  }

  return (
    <section className="grid gap-3 lg:grid-cols-3" aria-label="Continue practice">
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

  return (
    <article className="glass-card flex min-w-0 items-center gap-3 rounded-2xl border p-3.5">
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${visual.iconClass}`}
      >
        <PrepNovaSkillIcon name={visual.skillIcon} className="h-9 w-9" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-muted-foreground">
          {skill} · {completed}/{items.length} done
        </p>
        <p
          className="truncate text-sm font-bold text-foreground"
          title={current?.title}
        >
          {current?.title ?? "No activities yet"}
        </p>
      </div>
      {current ? (
        <Link
          href={current.href}
          prefetch={false}
          className={cn(
            buttonVariants({ variant: visual.buttonVariant, size: "sm" }),
            "shrink-0 gap-1",
          )}
        >
          {current.status === "in-progress" ? "Continue" : "Start"}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      ) : null}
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
        (!term || search.includes(term))
      );
    });
  }, [activeSkill, category, items, query, skill]);

  const changeFilter = (action: () => void) => {
    action();
    setVisible(8);
  };
  const hasFilters =
    Boolean(query) ||
    activeSkill !== (skill ?? "All") ||
    category !== "All";

  const resetFilters = () => {
    setQuery("");
    setActiveSkill(skill ?? "All");
    setCategory("All");
    setVisible(8);
  };

  return (
    <section className="grid gap-5" aria-labelledby="practice-library-title">
      <h2 id="practice-library-title" className="sr-only">
        Practice sets
      </h2>

      {summary}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-foreground">
            Available practice
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            Only published activities from the PrepNova content library are
            shown.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-muted-foreground">
          {stats ? (
            <>
              <span className="rounded-full bg-muted px-3 py-1.5">
                {stats.inProgress} in progress
              </span>
              <span className="rounded-full bg-muted px-3 py-1.5">
                {stats.completed} completed
              </span>
            </>
          ) : null}
          <span className="rounded-full bg-primary-subtle px-3 py-1.5 text-primary">
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>
        </div>
      </div>

      <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
          <label className="relative">
            <span className="sr-only">Search practice sets</span>
            <PrepNovaIcon
              name="search"
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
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
              className="min-h-12 w-full rounded-2xl border border-input bg-card pl-11 pr-3 text-sm outline-none transition focus:border-primary focus:ring-4 focus:ring-primary/10"
            />
          </label>
          <button
            type="button"
            onClick={resetFilters}
            disabled={!hasFilters}
            className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-2xl px-4 text-xs font-bold text-primary hover:bg-primary-subtle disabled:pointer-events-none disabled:opacity-35"
          >
            <PrepNovaIcon name="refresh" className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
        <div
          className="flex min-w-0 max-w-full gap-2 overflow-x-auto pb-1 scrollbar-thin"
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
                className={cn(
                  "min-h-10 shrink-0 rounded-full border px-4 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "border-primary/20 bg-primary/10 text-primary"
                    : "border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground",
                )}
              >
                {value === "All skills" ? "All-skill tests" : value}
              </button>
            );
          })}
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
        <div className="rounded-3xl border border-dashed border-border p-10 text-center">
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
          className="mx-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-card px-6 text-sm font-bold text-foreground shadow-sm transition hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  const primaryAction = item.status === "in-progress";
  return (
    <article className="glass-card glass-card-interactive group relative flex min-h-[15rem] flex-col overflow-hidden rounded-3xl border">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${styles.bar}`}
      />
      <div className="flex items-start justify-between gap-3 p-5 pb-0">
        <span
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${styles.iconClass}`}
        >
          <PrepNovaSkillIcon name={skillIcon} className="h-10 w-10" />
        </span>
        <div className="flex flex-wrap justify-end gap-1.5">
          {item.isPremium ? <EntitlementBadge entitlement="Premium" /> : null}
          <StatusBadge status={item.status} className="px-2 text-[10px]" />
        </div>
      </div>

      <div className="px-5 pt-4">
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-foreground transition-colors group-hover:text-primary">
          {item.title}
        </h3>
        <p className="mt-1.5 line-clamp-1 text-xs font-medium text-muted-foreground">
          <SkillLabel skill={item.skill} /> · {item.category} ·{" "}
          {item.difficulty}
        </p>
      </div>

      <div className="mt-auto px-5 pt-4">
        {item.progressPercent != null ? (
          <div
            className="pb-3"
            aria-label={`${item.progressPercent}% complete`}
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-muted-foreground">
              <span>Progress</span>
              <span className="tabular-nums">{item.progressPercent}%</span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${styles.bar}`}
                style={{
                  width: `${Math.min(Math.max(item.progressPercent, 0), 100)}%`,
                }}
              />
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-1.5 pb-4 text-[11px] font-medium text-muted-foreground">
          {item.questionCount != null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
              <PrepNovaIcon name="all-tests" className="h-3.5 w-3.5" />
              {item.questionCount}{" "}
              {item.kind === "writing"
                ? "task"
                : item.kind === "speaking"
                  ? "prompt"
                  : "questions"}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1">
            <PrepNovaIcon name="timer" className="h-3.5 w-3.5" />
            {item.durationMinutes} min
          </span>
          {item.score != null ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-subtle px-2.5 py-1 font-bold text-primary">
              <PrepNovaIcon name="results" className="h-3.5 w-3.5" />
              Band {item.score.toFixed(1)}
            </span>
          ) : null}
        </div>
      </div>

      <div className="border-t border-border/60 p-3">
        <Link
          href={item.href}
          prefetch={false}
          className={cn(
            "flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            primaryAction
              ? buttonVariants({ variant: styles.buttonVariant, size: "sm" })
              : `${styles.softButton} hover:brightness-95`,
            "min-h-11 w-full",
          )}
        >
          {item.actionLabel}
          <PrepNovaIcon
            name="arrow-right"
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
          />
        </Link>
      </div>
    </article>
  );
}

function SkillLabel({ skill }: { skill: LearnerLibrarySkill }) {
  return <>{skill === "All skills" ? "Full mock" : skill}</>;
}
