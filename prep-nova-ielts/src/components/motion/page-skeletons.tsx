"use client";

import { StudentShell } from "@/components/student/student-shell";
import { LoadingState } from "@/components/ui/loading-state";
import { Skeleton } from "@/components/ui/skeleton";

/**
 * Learner pages without a page-specific skeleton: the real sidebar stays put,
 * the header shows the real title when known, and the body shimmers.
 */
export function LearnerPageSkeleton({
  title = "",
  description,
}: {
  title?: string;
  description?: string;
}) {
  return (
    <StudentShell title={title} description={description} pending>
      <div
        className="grid gap-6"
        role="status"
        aria-busy="true"
        data-route-skeleton
      >
        <span className="sr-only">Loading page content</span>
        <Skeleton variant="card" className="min-h-40 w-full rounded-[28px]" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <SkeletonCard key={item} />
          ))}
        </div>
      </div>
    </StudentShell>
  );
}

function SkeletonCard() {
  return (
    <div
      className="pn-skeleton-card surface-card grid min-h-44 content-start gap-3 rounded-3xl border border-border bg-card p-5"
      aria-hidden="true"
    >
      <Skeleton className="h-11 w-11 rounded-2xl" />
      <Skeleton className="mt-3 h-5 w-2/3" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-4/5" />
    </div>
  );
}

/** Exam screens: a calm centred loader instead of page chrome. */
export function ExamLoadingScreen() {
  return (
    <div
      className="flex min-h-svh items-center justify-center px-4"
      data-route-skeleton
    >
      <LoadingState
        title="Preparing your test"
        description="Loading questions, audio and your saved answers."
      />
    </div>
  );
}

/** Marketing and account pages. */
export function PublicPageSkeleton() {
  return (
    <div
      className="pn-loading-enter mx-auto grid min-h-[60vh] w-full max-w-6xl gap-8 px-4 py-12 sm:px-6 lg:px-8"
      aria-busy="true"
      role="status"
      data-route-skeleton
      aria-label="Loading page"
    >
      <span className="sr-only">Loading page</span>
      <div className="grid justify-items-center gap-4 text-center">
        <Skeleton className="h-6 w-36 rounded-full" />
        <Skeleton className="h-11 w-full max-w-xl rounded-xl" />
        <Skeleton className="h-5 w-full max-w-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="pn-skeleton-card grid min-h-48 content-start gap-3 rounded-3xl border border-border bg-card p-6"
            aria-hidden="true"
          >
            <Skeleton className="h-12 w-12 rounded-2xl" />
            <Skeleton className="mt-4 h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Admin: the layout keeps its sidebar and top bar; this fills <main>. */
export function AdminPageSkeleton() {
  return (
    <div
      className="pn-loading-enter grid gap-6"
      role="status"
      aria-busy="true"
      aria-label="Loading"
      data-route-skeleton
    >
      <span className="sr-only">Loading admin page</span>
      <div className="grid gap-3">
        <Skeleton className="h-8 w-64 rounded-xl" />
        <Skeleton className="h-4 w-full max-w-lg" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <Skeleton key={item} variant="card" className="h-28 rounded-2xl" />
        ))}
      </div>
      <Skeleton variant="card" className="h-96 rounded-2xl" />
    </div>
  );
}
