"use client";

import type { ReactNode } from "react";
import { StudentShell } from "@/components/student/student-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { cn } from "@/lib/utils";

/*
 * Page-shaped loading states for learner routes. Each mirrors the grid,
 * spacing and rough heights of its page, so nothing jumps when the real
 * content replaces it. Static headings are shown as real text.
 */

function Card({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pn-skeleton-card surface-card rounded-3xl border border-border bg-card",
        className,
      )}
    >
      {children}
    </div>
  );
}

function Loading({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div
      className="grid min-w-0 gap-6"
      role="status"
      aria-busy="true"
      data-route-skeleton
    >
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function SectionHeading({ title, note }: { title?: string; note?: boolean }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {title ? (
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {title}
          </h2>
        ) : (
          <Skeleton className="h-7 w-48 rounded-xl" />
        )}
        {note ? <Skeleton className="mt-2 h-3 w-72 max-w-full" /> : null}
      </div>
      <Skeleton className="h-7 w-24 rounded-full" />
    </div>
  );
}

function Chips({ count, className }: { count: number; className?: string }) {
  return (
    <div className={cn("flex gap-2 overflow-hidden", className)}>
      {Array.from({ length: count }, (_, index) => (
        <Skeleton
          key={index}
          className={cn(
            "h-10 shrink-0 rounded-full",
            index === 0 ? "w-14" : "w-20",
          )}
        />
      ))}
    </div>
  );
}

function ListRows({ rows, className }: { rows: number; className?: string }) {
  return (
    <div className={cn("grid gap-0 divide-y divide-border", className)}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-4 py-4">
          <Skeleton className="h-10 w-10 shrink-0 rounded-xl" />
          <div className="grid min-w-0 flex-1 gap-2">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-4 w-20 sm:block" />
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Dashboard                                                           */
/* ------------------------------------------------------------------ */

export function DashboardSkeleton() {
  const skillCount = SPEAKING_ENABLED ? 4 : 3;
  return (
    // The greeting needs the learner's name, so the title is a placeholder.
    <StudentShell title="" description="" pending>
      <Loading label="Loading dashboard">
        <section className="grid gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Performance overview
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Your latest assessed scores, on the IELTS 0–9 scale.
              </p>
            </div>
            <Skeleton className="h-4 w-28" />
          </div>
          <div
            className={cn(
              "grid grid-cols-2 gap-3",
              skillCount === 4
                ? "xl:grid-cols-[1.4fr_repeat(4,minmax(0,1fr))]"
                : "xl:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))] [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1",
            )}
          >
            <Card className="col-span-2 grid min-h-[232px] content-start gap-3 p-5 xl:col-span-1">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="mt-2 h-12 w-40 rounded-xl" />
              <Skeleton className="h-7 w-24 rounded-full" />
            </Card>
            {Array.from({ length: skillCount }, (_, index) => (
              <Card
                key={index}
                className="grid min-h-[232px] content-start gap-3 p-5"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="h-10 w-10 rounded-xl" />
                  <Skeleton className="h-4 w-20" />
                </div>
                <Skeleton className="mt-2 h-9 w-20 rounded-xl" />
                <Skeleton className="h-1.5 w-full rounded-full" />
                <Skeleton className="h-3 w-24" />
                <Skeleton className="mt-3 h-3 w-32" />
              </Card>
            ))}
          </div>
        </section>
        <Card className="min-h-[354px] p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="grid gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="h-10 w-full max-w-md rounded-2xl" />
          </div>
          <Skeleton className="mt-6 h-[220px] w-full rounded-2xl" />
        </Card>
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2.25fr)_minmax(0,1fr)]">
          <Card className="p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="grid gap-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-4 w-16" />
            </div>
            <ListRows rows={5} className="mt-3" />
          </Card>
          <Card className="grid min-h-[405px] content-start gap-4 p-6">
            <Skeleton className="h-9 w-40 rounded-xl" />
            <Skeleton className="h-7 w-4/5 rounded-xl" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="mt-4 h-12 w-full rounded-xl" />
          </Card>
        </div>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Practice libraries: /tests, /tests/listening, /tests/reading, /writing */
/* ------------------------------------------------------------------ */

function PracticeCard() {
  return (
    <Card className="grid min-h-[258px] grid-rows-[1fr_auto] overflow-hidden">
      <div className="grid content-start gap-3 p-5">
        <div className="flex items-start justify-between">
          <Skeleton className="h-12 w-12 rounded-2xl" />
          <Skeleton className="h-6 w-24 rounded-full" />
        </div>
        <Skeleton className="mt-1 h-5 w-3/4" />
        <Skeleton className="h-3 w-1/2" />
        <div className="mt-1 flex gap-2">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-7 w-16 rounded-full" />
        </div>
      </div>
      <div className="border-t border-border p-3">
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </Card>
  );
}

export function PracticeLibrarySkeleton({
  title,
  description,
  summary,
  chips,
  action,
}: {
  title: string;
  description: string;
  /** "focus" = three continue cards (/tests); "hero" = one skill banner. */
  summary: "focus" | "hero";
  chips: number;
  action?: boolean;
}) {
  return (
    <StudentShell
      title={title}
      description={description}
      action={
        action ? <Skeleton className="h-10 w-40 rounded-full" /> : undefined
      }
      pending
    >
      <Loading label={`Loading ${title.toLowerCase()}`}>
        {summary === "focus" ? (
          <div className="grid gap-3 lg:grid-cols-3">
            {[0, 1, 2].map((item) => (
              <Card
                key={item}
                className="flex items-center gap-3 rounded-2xl p-3.5"
              >
                <Skeleton className="h-11 w-11 shrink-0 rounded-xl" />
                <div className="grid flex-1 gap-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-4 w-32" />
                </div>
                <Skeleton className="h-11 w-28 rounded-xl" />
              </Card>
            ))}
          </div>
        ) : (
          <Card className="grid min-h-[164px] gap-5 rounded-[28px] p-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-8">
            <Skeleton className="h-[72px] w-[72px] rounded-3xl" />
            <div className="grid gap-3">
              <Skeleton className="h-3 w-40" />
              <Skeleton className="h-7 w-full max-w-lg rounded-xl" />
              <div className="flex gap-2">
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-11 w-40 rounded-xl" />
          </Card>
        )}
        <section className="grid gap-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-foreground">
                Available practice
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Only published activities from the PrepNova content library are
                shown.
              </p>
            </div>
            <Skeleton className="h-7 w-24 rounded-full" />
          </div>
          <div className="grid gap-3">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Chips count={chips} />
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <PracticeCard key={index} />
            ))}
          </div>
        </section>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Results (/progress)                                                 */
/* ------------------------------------------------------------------ */

export function ResultsSkeleton() {
  return (
    <StudentShell
      title="Results"
      description="Your latest score, how it is growing, and every saved attempt."
      pending
    >
      <Loading label="Loading results">
        <Card className="grid min-h-[265px] items-center gap-6 rounded-[28px] p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)]">
          <Skeleton className="mx-auto h-32 w-32 rounded-full" />
          <div className="grid gap-3">
            <Skeleton className="h-7 w-72 max-w-full rounded-xl" />
            <Skeleton className="h-3 w-40" />
            <div className="mt-2 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-[88px] rounded-2xl" />
              ))}
            </div>
          </div>
        </Card>
        <Card className="min-h-[560px] p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="grid gap-2">
              <Skeleton className="h-5 w-32" />
              <Skeleton className="h-3 w-56" />
            </div>
            <Skeleton className="h-10 w-44 rounded-2xl" />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-[70px] rounded-2xl" />
            ))}
          </div>
          <Skeleton className="mt-6 h-[320px] w-full rounded-2xl" />
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="grid gap-2">
              <Skeleton className="h-5 w-24" />
              <Skeleton className="h-3 w-48" />
            </div>
            <Chips count={5} />
          </div>
          <div className="mt-5 grid gap-2">
            {Array.from({ length: 5 }, (_, index) => (
              <Skeleton key={index} className="h-[76px] rounded-2xl" />
            ))}
          </div>
        </Card>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Study plan                                                          */
/* ------------------------------------------------------------------ */

export function StudyPlanSkeleton() {
  return (
    <StudentShell
      title="Study plan"
      description="Follow a focused IELTS path built from your profile, results, feedback, and open mistakes."
      pending
    >
      <Loading label="Loading study plan">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <Card className="grid min-h-[300px] content-start gap-4 rounded-[28px] p-8">
            <Skeleton className="h-8 w-32 rounded-full" />
            <Skeleton className="h-9 w-3/4 rounded-xl" />
            <Skeleton className="h-4 w-2/3" />
            <div className="flex gap-2">
              <Skeleton className="h-8 w-24 rounded-full" />
              <Skeleton className="h-8 w-36 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-12 w-52 rounded-xl" />
          </Card>
          <Card className="grid min-h-[300px] content-start gap-4 p-6">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-6 w-48 rounded-xl" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-3 h-10 w-36 rounded-xl" />
          </Card>
        </div>
        <Card className="min-h-[265px] p-6">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-3 h-5 w-44" />
          <div className="mt-8 grid grid-cols-4 gap-6 md:grid-cols-8">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="grid gap-3">
                <Skeleton className="h-8 w-8 rounded-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            ))}
          </div>
        </Card>
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1].map((item) => (
            <Card
              key={item}
              className="grid min-h-[200px] content-start gap-4 p-6"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="grid gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-44" />
                </div>
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </Card>
          ))}
        </div>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Vocabulary                                                          */
/* ------------------------------------------------------------------ */

export function VocabularySkeleton() {
  return (
    <StudentShell
      title="Vocabulary"
      description="Save IELTS vocabulary, review flashcards, and turn learning mistakes into useful words."
      pending
    >
      <Loading label="Loading vocabulary">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <Card className="grid min-h-[358px] content-start gap-4 rounded-[28px] p-8">
            <Skeleton className="h-8 w-36 rounded-full" />
            <Skeleton className="h-10 w-2/3 rounded-xl" />
            <Skeleton className="h-4 w-1/2" />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <Skeleton key={item} className="h-[72px] rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-11 w-44 rounded-xl" />
          </Card>
          <Card className="grid min-h-[358px] content-start gap-4 rounded-[28px] p-8">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-10 w-1/2 rounded-xl" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-[76px] w-full rounded-2xl" />
          </Card>
        </div>
        <Skeleton className="h-14 w-full max-w-sm rounded-2xl" />
        <Card className="flex flex-wrap items-center gap-3 rounded-3xl p-3.5">
          <Skeleton className="h-11 min-w-48 flex-1 rounded-xl" />
          <Skeleton className="h-11 w-40 rounded-xl" />
          <Skeleton className="h-11 w-32 rounded-xl" />
        </Card>
        <Card className="px-5">
          <ListRows rows={5} />
        </Card>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Mistakes                                                            */
/* ------------------------------------------------------------------ */

export function MistakesSkeleton() {
  return (
    <StudentShell
      title="Mistakes"
      description={
        SPEAKING_ENABLED
          ? "Review wrong answers, grammar issues, repeated vocabulary, and weak Speaking responses."
          : "Review wrong answers, grammar issues, and repeated vocabulary."
      }
      pending
    >
      <Loading label="Loading mistakes">
        <Card className="grid min-h-[285px] content-start gap-4 rounded-[28px] p-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="grid gap-4">
            <Skeleton className="h-8 w-36 rounded-full" />
            <Skeleton className="h-8 w-full max-w-xl rounded-xl" />
            <Skeleton className="h-8 w-2/3 rounded-xl" />
            <Skeleton className="h-11 w-32 rounded-xl" />
          </div>
          <div className="flex gap-3">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-[72px] w-24 rounded-2xl" />
            ))}
          </div>
        </Card>
        <div className="grid gap-3">
          <Chips count={4} />
          <Chips count={5} />
        </div>
        {[0, 1].map((item) => (
          <Card
            key={item}
            className="grid min-h-[220px] content-start gap-4 p-6"
          >
            <div className="flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-32 rounded-full" />
            </div>
            <Skeleton className="h-5 w-full" />
            <Skeleton className="h-5 w-3/4" />
            <div className="grid gap-3 md:grid-cols-2">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
            </div>
          </Card>
        ))}
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Account & Plan (/billing) and Settings (/profile)                   */
/* ------------------------------------------------------------------ */

function ProfileBanner() {
  return (
    <Card className="flex min-h-[136px] items-center gap-5 rounded-[28px] p-6 sm:p-8">
      <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
      <div className="grid flex-1 gap-2">
        <Skeleton className="h-6 w-44 rounded-xl" />
        <Skeleton className="h-3 w-52" />
      </div>
      <Skeleton className="hidden h-11 w-32 rounded-xl sm:block" />
    </Card>
  );
}

export function AccountSkeleton() {
  return (
    <StudentShell
      title="Account & Plan"
      description="Review your profile, current access, real usage, payments, and supported security flows."
      pending
    >
      <Loading label="Loading account">
        <ProfileBanner />
        <div className="grid items-start gap-4 lg:grid-cols-2">
          <Card className="grid min-h-[620px] content-start gap-4 p-6">
            <div className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 rounded-2xl" />
              <div className="grid gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-6 w-32 rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Skeleton className="h-16 rounded-2xl" />
              <Skeleton className="h-16 rounded-2xl" />
            </div>
            <Skeleton className="h-12 rounded-2xl" />
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-14 rounded-2xl" />
            ))}
            <div className="flex gap-2">
              <Skeleton className="h-11 w-36 rounded-xl" />
              <Skeleton className="h-11 w-32 rounded-xl" />
            </div>
          </Card>
          <div className="grid gap-4">
            <Card className="grid min-h-[380px] content-start gap-4 p-6">
              <Skeleton className="h-6 w-44 rounded-xl" />
              {[0, 1, 2].map((item) => (
                <Skeleton key={item} className="h-16 rounded-2xl" />
              ))}
            </Card>
            <Card className="grid min-h-[200px] content-start gap-4 p-6">
              <Skeleton className="h-6 w-36 rounded-xl" />
              <Skeleton className="h-16 rounded-2xl" />
            </Card>
          </div>
        </div>
      </Loading>
    </StudentShell>
  );
}

export function SettingsSkeleton() {
  return (
    <StudentShell
      title="Settings"
      description="Manage the profile and study preferences PrepNova currently supports."
      pending
    >
      <Loading label="Loading settings">
        <ProfileBanner />
        <Skeleton className="h-12 w-full max-w-2xl rounded-2xl" />
        <Card className="grid min-h-[560px] content-start gap-5 p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <div className="grid gap-2">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-3 w-60" />
            </div>
          </div>
          <Skeleton className="h-[104px] rounded-2xl" />
          {[0, 1].map((item) => (
            <div key={item} className="grid gap-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-12 rounded-xl" />
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <Skeleton className="h-11 w-24 rounded-xl" />
            <Skeleton className="h-11 w-36 rounded-xl" />
          </div>
        </Card>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Simple lists: notifications, writing submissions                    */
/* ------------------------------------------------------------------ */

export function ListPageSkeleton({
  title,
  description,
  eyebrow,
  rows = 4,
}: {
  title: string;
  description: string;
  eyebrow?: string;
  rows?: number;
}) {
  return (
    <StudentShell
      title={title}
      description={description}
      eyebrow={eyebrow}
      pending
    >
      <Loading label={`Loading ${title.toLowerCase()}`}>
        <SectionHeading note />
        <Card className="px-5">
          <ListRows rows={rows} />
        </Card>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* One hero card: full mock, articles                                  */
/* ------------------------------------------------------------------ */

export function HeroPageSkeleton({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <StudentShell title={title} description={description} pending>
      <Loading label={`Loading ${title.toLowerCase()}`}>
        <Card className="grid min-h-[392px] content-start gap-5 rounded-[28px] p-8 sm:p-12">
          <Skeleton className="h-8 w-28 rounded-full" />
          <Skeleton className="h-11 w-full max-w-md rounded-xl" />
          <Skeleton className="h-4 w-full max-w-xl" />
          <Skeleton className="h-4 w-2/3 max-w-lg" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-40 rounded-full" />
            <Skeleton className="h-8 w-28 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-12 w-48 rounded-xl" />
        </Card>
      </Loading>
    </StudentShell>
  );
}

/* ------------------------------------------------------------------ */
/* Help center                                                         */
/* ------------------------------------------------------------------ */

export function HelpSkeleton() {
  return (
    <StudentShell
      title="Help Center"
      description="Find verified answers and truthful support options for PrepNova."
      pending
    >
      <Loading label="Loading help center">
        <Card className="grid min-h-[350px] content-center justify-items-center gap-4 rounded-[28px] p-8">
          <Skeleton className="h-7 w-40 rounded-full" />
          <Skeleton className="h-10 w-72 max-w-full rounded-xl" />
          <Skeleton className="h-4 w-96 max-w-full" />
          <Skeleton className="mt-2 h-12 w-full max-w-md rounded-2xl" />
        </Card>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((item) => (
            <Card
              key={item}
              className="grid min-h-[150px] content-start gap-3 p-5"
            >
              <Skeleton className="h-10 w-10 rounded-xl" />
              <Skeleton className="mt-2 h-4 w-28" />
              <Skeleton className="h-3 w-full" />
            </Card>
          ))}
        </div>
        <Card className="min-h-[420px] p-6">
          <Skeleton className="h-5 w-40" />
          <div className="mt-5 grid gap-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-12 rounded-2xl" />
            ))}
          </div>
        </Card>
      </Loading>
    </StudentShell>
  );
}
