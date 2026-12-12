import type { Metadata } from "next";
import {
  studentGroups,
  studentScoring,
  studentFormatting,
} from "@/lib/ielts/student";
import { notFound } from "next/navigation";
import { ReadingTestRunner } from "@/components/reading/reading-test-runner";
import { getReadingTestForAttempt } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Reading test" };

export const dynamic = "force-dynamic";
type ReadingAttemptPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReadingAttemptPage({
  params,
}: ReadingAttemptPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const { test, latestAttempt } = await getReadingTestForAttempt(
    id,
    session.user.id,
  );

  if (!test) {
    notFound();
  }

  return (
    <ReadingTestRunner
      mode="practice"
      test={{
        id: test.id,
        title: test.title,
        durationMinutes: test.durationMinutes ?? 60,
        passages: test.sections.map((section) => {
          const passage = section.readingPassages[0];

          return {
            id: section.id,
            title: passage?.title ?? section.title,
            content: passage?.content ?? "",
            formatting: studentFormatting(test.authoring, section.id),
            instructions: section.instructions ?? "",
            order: section.order,
            groups: studentGroups(section.questionGroups),
            questions: section.questions.map((question) => ({
              authored: studentScoring(question.scoring),
              id: question.id,
              prompt: question.prompt,
              questionType: question.questionType,
              order: question.order,
              options: question.options.map((option) => ({
                id: option.id,
                text: option.text,
                order: option.order,
              })),
            })),
          };
        }),
      }}
      initialAttemptId={latestAttempt?.id ?? null}
      initialCurrentQuestionIndex={latestAttempt?.currentQuestionIndex ?? 0}
      initialTimeRemainingSec={latestAttempt?.timeRemainingSec ?? null}
      initialAnswers={Object.fromEntries(
        latestAttempt?.answers.map((answer) => [
          answer.questionId,
          {
            value: answer.textAnswer ?? "",
            selectedOptionId: answer.selectedOptionId,
            markedForReview: answer.markedForReview,
          },
        ]) ?? [],
      )}
    />
  );
}
