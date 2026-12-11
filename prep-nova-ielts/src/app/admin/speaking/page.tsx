import type { Metadata } from "next";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminSpeakingManager } from "@/components/speaking/admin-speaking-manager";
import { getAdminSpeakingQuestions } from "@/lib/speaking";

export const metadata: Metadata = { title: "Admin · Speaking" };

export const dynamic = "force-dynamic";

export default async function AdminSpeakingPage() {
  const questions = await getAdminSpeakingQuestions();

  return (
    <>
      <AdminPageHeader
        title="Speaking content"
        description="Create, publish, edit, and review Speaking Part 1 questions, Part 2 cue cards, and Part 3 discussions."
        eyebrow="Content"
        tone="pink"
      />
      <AdminSpeakingManager
        initialQuestions={questions.map((question) => ({
          id: question.id,
          title: question.title ?? `Speaking Part ${question.part}`,
          prompt: question.prompt,
          cuePoints: question.cuePoints,
          topic: question.topic ?? "",
          part: question.part,
          difficulty: question.difficulty,
          sampleAnswer: question.sampleAnswer ?? "",
          status: question.status,
          preparationSeconds: question.preparationSeconds ?? 0,
          answerSeconds: question.answerSeconds ?? 60,
          submissionCount: question._count.submissions,
        }))}
      />
    </>
  );
}
