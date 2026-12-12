import type { Metadata } from "next";
import { studentGroups, studentScoring } from "@/lib/ielts/student";
import { notFound } from "next/navigation";
import { ListeningTestRunner } from "@/components/listening/listening-test-runner";
import { getListeningTestForAttempt } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening test" };

export const dynamic = "force-dynamic";
type ListeningAttemptPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ListeningAttemptPage({
  params,
}: ListeningAttemptPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const { test, latestAttempt } = await getListeningTestForAttempt(
    id,
    session.user.id,
  );

  if (!test) {
    notFound();
  }

  return (
    <ListeningTestRunner
      mode="practice"
      test={{
        id: test.id,
        title: test.title,
        durationMinutes: test.durationMinutes ?? 30,
        parts: test.sections.map((section) => ({
          id: section.id,
          title: section.title,
          instructions: section.instructions ?? "",
          order: section.order,
          audio: section.listeningAudio
            ? {
                title: section.listeningAudio.title ?? section.title,
                url: section.listeningAudio.audioUrl,
                start: section.listeningAudio.startSec ?? 0,
                end: section.listeningAudio.endSec,
              }
            : null,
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
        })),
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
