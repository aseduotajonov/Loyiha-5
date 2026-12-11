import type { Metadata } from "next";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { SectionMockCallout } from "@/components/mock/section-mock-callout";
import { StudentShell } from "@/components/student/student-shell";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Reading tests" };

export const dynamic = "force-dynamic";

export default async function ReadingTestsPage() {
  const session = await requireAuth("/tests/reading");
  const data = await getLearnerLibrary(session.user.id, "reading");
  const items = filterLearnerLibrary(data.items, "Reading");
  return (
    <StudentShell
      title="Reading"
      description="Build speed, accuracy, and comprehension across published IELTS Reading practice."
    >
      <LibrarySummaryCards data={data} skill="Reading" />
      <SectionMockCallout skill="reading" />
      <LearnerPracticeLibrary
        items={items}
        skill="Reading"
        searchPlaceholder="Search reading tests..."
      />
    </StudentShell>
  );
}
