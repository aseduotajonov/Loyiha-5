import { MistakeNotebook } from "@/components/learning/mistake-notebook";
import { StudentShell } from "@/components/student/student-shell";
import { getLearningMistakes } from "@/lib/mistakes";
import { requirePlanEntitlement } from "@/lib/rbac";

export const dynamic = "force-dynamic";

export default async function MistakesPage() {
  const { session } = await requirePlanEntitlement("mistakeNotebook");
  const mistakes = await getLearningMistakes(session.user.id);

  return (
    <StudentShell
      title="Mistakes"
      description="Review wrong answers, grammar issues, repeated vocabulary, and weak Speaking responses."
    >
      <MistakeNotebook
        initialMistakes={mistakes.map((mistake) => ({
          id: mistake.id,
          skill: mistake.skill,
          source: mistake.source,
          category: mistake.category,
          questionType: mistake.questionType ?? mistake.question?.questionType ?? null,
          questionText: mistake.questionText ?? mistake.question?.prompt ?? null,
          note: mistake.note,
          userAnswer: mistake.userAnswer,
          correctAnswer: mistake.correctAnswer,
          explanation: mistake.explanation,
          correction: mistake.correction,
          retryUrl: mistake.retryUrl ?? fallbackRetryUrl(mistake),
          status: mistake.status,
          createdAt: mistake.createdAt.toISOString(),
        }))}
      />
    </StudentShell>
  );
}

function fallbackRetryUrl(mistake: Awaited<ReturnType<typeof getLearningMistakes>>[number]) {
  const testId = mistake.question?.section.test.id;
  if (mistake.skill === "LISTENING" && testId) return `/tests/listening/${testId}`;
  if (mistake.skill === "READING" && testId) return `/tests/reading/${testId}`;
  if (mistake.skill === "WRITING") return "/writing";
  if (mistake.skill === "SPEAKING") return "/speaking/practice";
  return null;
}
