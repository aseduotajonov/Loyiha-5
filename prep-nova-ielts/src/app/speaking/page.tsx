import {
  LearnerPracticeLibrary,
  LibrarySummaryCards,
} from "@/components/student/learner-practice-library";
import { StudentShell } from "@/components/student/student-shell";
import { speakingDisclaimer } from "@/constants/speaking";
import { filterLearnerLibrary, getLearnerLibrary } from "@/lib/learner-library";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function SpeakingPage() {
  const session = await requireAuth("/speaking");
  const data = await getLearnerLibrary(session.user.id, "speaking");
  const items = filterLearnerLibrary(data.items, "Speaking");
  return (
    <StudentShell
      title="Speaking"
      description="Build fluency, confidence, and response quality across published IELTS Speaking prompts."
    >
      <LibrarySummaryCards data={data} skill="Speaking" />
      <LearnerPracticeLibrary
        items={items}
        skill="Speaking"
        searchPlaceholder="Search speaking prompts..."
      />
      <p className="rounded-xl border border-speaking/15 bg-speaking-subtle px-4 py-3 text-xs leading-5 text-muted-foreground">
        {speakingDisclaimer}
      </p>
    </StudentShell>
  );
}
