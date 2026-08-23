import { AdminPageHeader } from "@/components/admin/admin-page-header";
import {
  AdminListeningManager,
  type AdminListeningTestRow,
} from "@/components/listening/admin-listening-manager";
import { getAdminListeningTests } from "@/lib/listening";

export const dynamic = "force-dynamic";
export default async function AdminListeningPage() {
  const tests = await getAdminListeningTests();
  const rows: AdminListeningTestRow[] = tests.map((test) => ({
    id: test.id,
    title: test.title,
    slug: test.slug,
    description: test.description,
    status: test.status,
    durationMinutes: test.durationMinutes,
    attemptsCount: test._count.attempts,
    parts: test.sections.map((section) => ({
      title: section.title,
      instructions: section.instructions ?? "",
      order: section.order,
      durationMinutes: section.durationMinutes,
      audioTitle: section.listeningAudio?.title ?? section.title,
      audioUrl: section.listeningAudio?.audioUrl ?? "",
      durationSec: section.listeningAudio?.durationSec ?? null,
      transcript: section.listeningAudio?.transcript ?? "",
      questions: section.questions.map((question) => ({
        prompt: question.prompt,
        questionType: question.questionType as never,
        difficulty: question.difficulty,
        correctAnswer: question.correctAnswer ?? "",
        explanation: question.explanation ?? "",
        order: question.order,
        options: question.options.map((option) => ({
          text: option.text,
          isCorrect: option.isCorrect,
          order: option.order,
        })),
      })),
    })),
  }));

  return (
    <>
      <AdminPageHeader
        title="Listening content"
        description="Create, edit, publish, and manage four-part IELTS Listening tests from the database."
      />
      <AdminListeningManager tests={rows} />
    </>
  );
}
