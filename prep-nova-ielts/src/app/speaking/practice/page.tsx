import type { Metadata } from "next";
import { SpeakingPracticeWorkspace } from "@/components/speaking/speaking-practice-workspace";
import { getSpeakingPracticeData } from "@/lib/speaking";
import { redirect } from "next/navigation";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Speaking practice" };

export const dynamic = "force-dynamic";

type SpeakingPracticePageProps = {
  searchParams: Promise<{ questionId?: string }>;
};

export default async function SpeakingPracticePage({
  searchParams,
}: SpeakingPracticePageProps) {
  if (!SPEAKING_ENABLED) redirect("/speaking");
  const session = await requireAuth();
  const { questionId } = await searchParams;
  const { questions, usage } = await getSpeakingPracticeData(session.user.id);

  return (
    <SpeakingPracticeWorkspace
      sessionTitle={
        questions.find((question) => question.id === questionId)?.section.test
          .title ??
        questions[0]?.section.test.title ??
        null
      }
      questions={questions.map((question) => ({
        id: question.id,
        title: question.title ?? `Speaking Part ${question.part}`,
        prompt: question.prompt,
        cuePoints: question.cuePoints,
        topic: question.topic ?? "",
        part: question.part,
        difficulty: question.difficulty,
        preparationSeconds: question.preparationSeconds ?? 0,
        answerSeconds: question.answerSeconds ?? 60,
      }))}
      initialUsage={usage}
      aiEnabled={Boolean(process.env.OPENAI_API_KEY)}
      initialQuestionId={questionId ?? null}
    />
  );
}
