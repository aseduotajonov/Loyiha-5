import { notFound } from "next/navigation";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { getReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";
type ReadingResultPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
};

export default async function ReadingResultPage({ params }: ReadingResultPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const attempt = await getReadingResult({ userId: session.user.id, testId: id, attemptId });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ResultSummaryView
      skillLabel="Reading"
      sectionLabel="Passage"
      testId={id}
      attemptId={attempt.id}
      testTitle={attempt.test.title}
      durationMinutes={attempt.test.durationMinutes ?? 60}
      timeRemainingSec={attempt.timeRemainingSec}
      totalScore={attempt.result.totalScore ?? 0}
      bandScore={attempt.result.bandScore}
      summary={attempt.result.summary}
      questionTypeLabels={readingQuestionTypeLabels}
      sections={attempt.test.sections.map((section) => ({
        id: section.id,
        title: section.readingPassages[0]?.title ?? section.title,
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
