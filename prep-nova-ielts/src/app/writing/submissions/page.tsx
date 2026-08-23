import Link from "next/link";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StudentShell } from "@/components/student/student-shell";
import { EmptyState } from "@/components/student/empty-state";
import { writingTaskTypeLabels } from "@/constants/writing";
import { getWritingSubmissions } from "@/lib/writing";
import { requireAuth } from "@/lib/rbac";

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
        <section className="glass-panel divide-y divide-border/55 overflow-hidden rounded-[22px] border">
          {submissions.map((submission) => (
            <article key={submission.id} className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <FileText className="h-4 w-4" aria-hidden="true" />
                    {writingTaskTypeLabels[submission.writingTask.taskType]}
                  </div>
                  <h2 className="mt-2 text-lg font-bold">{submission.writingTask.title}</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {submission.status} - {submission.wordCount ?? 0} words
                    {submission.aiEvaluation?.overallBand
                      ? ` - Estimated band ${submission.aiEvaluation.overallBand.toFixed(1)}`
                      : ""}
                  </p>
                </div>
                <Button asChild>
                  <Link href={`/writing/submissions/${submission.id}`}>Open</Link>
                </Button>
              </div>
            </article>
          ))}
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
