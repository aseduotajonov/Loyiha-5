import type { Metadata } from "next";
import { StudyPlanManager } from "@/components/learning/study-plan-manager";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";
import { getStudentVocabulary } from "@/lib/student-dashboard";
import { getActiveLearningPlan, getStudyPlanPreview } from "@/lib/study-plan";
import { getSubscriptionAccess } from "@/lib/subscription";

export const metadata: Metadata = { title: "Study plan" };

export const dynamic = "force-dynamic";

export default async function StudyPlanPage() {
  const session = await requireAuth();
  const [studyPlan, preview, access, vocabulary] = await Promise.all([
    getActiveLearningPlan(session.user.id),
    getStudyPlanPreview(session.user.id),
    getSubscriptionAccess(session.user.id),
    getStudentVocabulary(session.user.id),
  ]);

  return (
    <StudentShell
      title="Study plan"
      description="Follow a focused IELTS path built from your profile, results, feedback, and open mistakes."
    >
      <StudyPlanManager
        initialPlan={
          studyPlan
            ? {
                ...studyPlan,
                startDate: studyPlan.startDate.toISOString(),
                endDate: studyPlan.endDate?.toISOString() ?? null,
                weeklyGoals: studyPlan.weeklyGoals.map((goal) => ({
                  ...goal,
                  dueDate: goal.dueDate?.toISOString() ?? null,
                })),
                dailyTasks: studyPlan.dailyTasks.map((task) => ({
                  ...task,
                  dueDate: task.dueDate?.toISOString() ?? null,
                })),
              }
            : null
        }
        preview={{
          ...preview,
          examDate: preview.examDate?.toISOString() ?? null,
        }}
        canGenerate={access.entitlements.aiStudyPlan}
        recentlyMastered={vocabulary
          .filter((item) => item.mastery >= 80)
          .slice(0, 6)
          .map((item) => ({ id: item.id, word: item.word, mastery: item.mastery }))}
      />
    </StudentShell>
  );
}
