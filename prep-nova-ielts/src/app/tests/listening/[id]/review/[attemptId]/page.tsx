import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { getListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const dynamic = "force-dynamic";
type ListeningReviewPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ListeningReviewPage({
  params,
  searchParams,
}: ListeningReviewPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const filters = await searchParams;
  const attempt = await getListeningResult({ userId: session.user.id, testId: id, attemptId });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ReviewView
      skillLabel="Listening"
      sectionLabel="Part"
      testId={id}
      attemptId={attempt.id}
      testTitle={attempt.test.title}
      questionTypeLabels={listeningQuestionTypeLabels}
      filter={filters.status}
      questionNumber={filters.q}
      sections={attempt.test.sections.map((section) => ({
        id: section.id,
        title: section.title,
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
