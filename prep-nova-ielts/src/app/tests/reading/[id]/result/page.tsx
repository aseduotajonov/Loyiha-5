import { notFound } from "next/navigation";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { getLatestReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";
type ReadingLatestResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReadingLatestResultPage({ params }: ReadingLatestResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const attempt = await getLatestReadingResult({ userId: session.user.id, testId: id });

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
