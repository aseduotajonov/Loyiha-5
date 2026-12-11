import type { Metadata } from "next";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { MistakeNotebook } from "@/components/learning/mistake-notebook";
import { StudentShell } from "@/components/student/student-shell";
import { getLearningMistakes } from "@/lib/mistakes";
import { requirePlanEntitlement } from "@/lib/rbac";

export const metadata: Metadata = { title: "Mistake notebook" };

export const dynamic = "force-dynamic";

export default async function MistakesPage() {
  const { session } = await requirePlanEntitlement("mistakeNotebook");
  // Speaking mistakes cannot be retried while Speaking is closed; they stay
  // saved and reappear when it opens.
  const mistakes = (await getLearningMistakes(session.user.id)).filter(
    (mistake) => SPEAKING_ENABLED || mistake.skill !== "SPEAKING",
  );

  return (
    <StudentShell
      title="Mistakes"
      description={
        SPEAKING_ENABLED
          ? "Review wrong answers, grammar issues, repeated vocabulary, and weak Speaking responses."
          : "Review wrong answers, grammar issues, and repeated vocabulary."
      }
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
