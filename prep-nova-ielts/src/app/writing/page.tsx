import type { Metadata } from "next";
import Link from "next/link";
import { History } from "lucide-react";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { StudentShell } from "@/components/student/student-shell";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Writing" };

export const dynamic = "force-dynamic";

export default async function WritingPage() {
  const session = await requireAuth("/writing");
  const data = await getLearnerLibrary(session.user.id, "writing");
  const items = filterLearnerLibrary(data.items, "Writing");
  return (
    <StudentShell
      title="Writing"
      description="Build structure, clarity, and task response across the published IELTS Writing library."
      action={
        <Link
          href="/writing/submissions"
          prefetch={false}
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-border bg-card px-4 text-xs font-bold text-primary shadow-sm hover:border-primary/30"
        >
          <History className="h-4 w-4" aria-hidden="true" />
          Writing history
        </Link>
      }
    >
      <LibrarySummaryCards data={data} skill="Writing" />
      <LearnerPracticeLibrary
        items={items}
        skill="Writing"
        searchPlaceholder="Search writing tasks..."
      />
    </StudentShell>
  );
}
