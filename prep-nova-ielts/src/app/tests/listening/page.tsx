import type { Metadata } from "next";
import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { SectionMockCallout } from "@/components/mock/section-mock-callout";
import { StudentShell } from "@/components/student/student-shell";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening tests" };

export const dynamic = "force-dynamic";

export default async function ListeningTestsPage() {
  const session = await requireAuth("/tests/listening");
  const data = await getLearnerLibrary(session.user.id, "listening");
  const items = filterLearnerLibrary(data.items, "Listening");
  return (
    <StudentShell
      title="Listening"
      description="Build accuracy across published IELTS Listening practice with autosave and result review."
    >
      <LibrarySummaryCards data={data} skill="Listening" />
      <SectionMockCallout skill="listening" />
      <LearnerPracticeLibrary
        items={items}
        skill="Listening"
        searchPlaceholder="Search listening tests..."
      />
    </StudentShell>
  );
}
