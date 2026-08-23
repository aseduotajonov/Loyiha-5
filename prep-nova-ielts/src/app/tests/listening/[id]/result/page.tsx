import { notFound } from "next/navigation";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { getLatestListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";
type ListeningLatestResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ListeningLatestResultPage({
  params,
}: ListeningLatestResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const attempt = await getLatestListeningResult({ userId: session.user.id, testId: id });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ResultSummaryView
      skillLabel="Listening"
      sectionLabel="Part"
      testId={id}
      attemptId={attempt.id}
      testTitle={attempt.test.title}
      durationMinutes={attempt.test.durationMinutes ?? 30}
      timeRemainingSec={attempt.timeRemainingSec}
      totalScore={attempt.result.totalScore ?? 0}
      bandScore={attempt.result.bandScore}
      summary={attempt.result.summary}
      questionTypeLabels={listeningQuestionTypeLabels}
      sections={attempt.test.sections.map((section) => ({
        id: section.id,
        title: section.title,
        order: section.order,
        questions: section.questions.map((question) => ({
          id: question.id,
          questionType: question.questionType,
        })),
      }))}
      answers={attempt.answers.map((answer) => ({
        questionId: answer.questionId,
        textAnswer: answer.textAnswer,
        selectedOptionId: answer.selectedOptionId,
        isCorrect: answer.isCorrect,
      }))}
    />
  );
}
