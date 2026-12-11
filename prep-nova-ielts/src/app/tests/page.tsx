import type { Metadata } from "next";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { StudentShell } from "@/components/student/student-shell";
import { getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Practice tests" };

export const dynamic = "force-dynamic";

export default async function TestsPage() {
  const session = await requireAuth("/tests");
  const data = await getLearnerLibrary(session.user.id);

  return (
    <StudentShell
      title="All Tests"
      description="Find the right published practice for today."
    >
      <div className="w-full">
        <LearnerPracticeLibrary
          items={data.items}
          stats={data.stats}
          searchPlaceholder="Search tests"
          summary={<LibrarySummaryCards key="library-summary" data={data} />}
        />
      </div>
    </StudentShell>
  );
}
