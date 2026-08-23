import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { getReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";
type ReadingReviewPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ReadingReviewPage({ params, searchParams }: ReadingReviewPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const filters = await searchParams;
  const attempt = await getReadingResult({ userId: session.user.id, testId: id, attemptId });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ReviewView
      skillLabel="Reading"
      sectionLabel="Passage"
      testId={id}
      attemptId={attempt.id}
      testTitle={attempt.test.title}
      questionTypeLabels={readingQuestionTypeLabels}
      filter={filters.status}
      questionNumber={filters.q}
      sections={attempt.test.sections.map((section) => ({
        id: section.id,
        title: section.readingPassages[0]?.title ?? section.title,
        order: section.order,
        questions: section.questions.map((question) => ({
          id: question.id,
          prompt: question.prompt,
          questionType: question.questionType,
          correctAnswer: question.correctAnswer,
          explanation: question.explanation,
        })),
      }))}
      answers={attempt.answers.map((answer) => ({
        questionId: answer.questionId,
        textAnswer: answer.textAnswer,
        selectedOptionId: answer.selectedOptionId,
        selectedOption: answer.selectedOption ? { text: answer.selectedOption.text } : null,
        isCorrect: answer.isCorrect,
        markedForReview: answer.markedForReview,
      }))}
    />
  );
}
