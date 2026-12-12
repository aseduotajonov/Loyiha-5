import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ArrowRight, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentShell } from "@/components/student/student-shell";
import { EmptyState } from "@/components/student/empty-state";
import { writingTaskTypeLabels } from "@/constants/writing";
import { getWritingSubmissions } from "@/lib/writing";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Writing submissions" };

export const dynamic = "force-dynamic";
export default async function WritingSubmissionsPage() {
  const session = await requireAuth();
  const submissions = await getWritingSubmissions(session.user.id);

  return (
    <StudentShell
      eyebrow="Writing history"
      title="Writing submissions"
      description="Drafts, submitted essays, and AI feedback."
      action={
        <Button asChild variant="secondary">
          <Link href="/writing">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to writing
          </Link>
        </Button>
      }
    >
      {submissions.length ? (
        <section className="grid gap-3" aria-label="Writing submissions">
          {submissions.map((submission) => {
            const band = submission.aiEvaluation?.overallBand ?? null;
            return (
              <Link
                key={submission.id}
                href={`/writing/submissions/${submission.id}`}
                className="glass-card glass-card-interactive group grid gap-4 rounded-3xl border p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-6"
              >
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-writing-subtle text-writing-strong">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                    <span className="rounded-full bg-writing-subtle px-2.5 py-1 text-writing-strong">
                      {writingTaskTypeLabels[submission.writingTask.taskType]}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-1 capitalize text-muted-foreground">
                      {submission.status.toLowerCase().replaceAll("_", " ")}
                    </span>
                    <span className="rounded-full bg-muted px-2.5 py-1 text-muted-foreground">
                      {submission.wordCount ?? 0} words
                    </span>
                  </div>
                  <h2 className="mt-2 truncate text-base font-bold transition-colors group-hover:text-primary">
                    {submission.writingTask.title}
                  </h2>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
                      Est. band
                    </p>
                    <p className="text-2xl font-bold tracking-tight text-foreground">
                      {band != null ? band.toFixed(1) : "—"}
                    </p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary transition group-hover:translate-x-0.5">
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </Link>
            );
          })}
        </section>
      ) : (
        <EmptyState
          title="No writing submissions yet"
          description="Start a published Writing task and your saved drafts and evaluated responses will appear here."
          icon={FileText}
          artwork="articles"
          action={
            <Button asChild>
              <Link href="/writing">Browse Writing tasks</Link>
            </Button>
          }
        />
      )}
    </StudentShell>
  );
}
