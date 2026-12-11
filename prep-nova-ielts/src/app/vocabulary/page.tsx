import type { Metadata } from "next";
import { VocabularyNotebook } from "@/components/learning/vocabulary-notebook";
import { StudentShell } from "@/components/student/student-shell";
import { requirePlanEntitlement } from "@/lib/rbac";
import { getVocabularyNotebook } from "@/lib/vocabulary";

export const metadata: Metadata = { title: "Vocabulary notebook" };

export const dynamic = "force-dynamic";

type VocabularyPageProps = {
  searchParams: Promise<{ mode?: string }>;
};

export default async function VocabularyPage({ searchParams }: VocabularyPageProps) {
  const { session } = await requirePlanEntitlement("vocabularyNotebook");
  const { mode } = await searchParams;
  const notebook = await getVocabularyNotebook(session.user.id);
  const initialMode =
    mode === "review" ? "REVIEW" : mode === "suggestions" ? "SUGGESTIONS" : "NOTEBOOK";

  return (
    <StudentShell
      title="Vocabulary"
      description="Save IELTS vocabulary, review flashcards, and turn learning mistakes into useful words."
    >
      <VocabularyNotebook
        initialMode={initialMode}
        initialItems={notebook.items.map((item) => ({
          ...item,
          lastReviewedAt: item.lastReviewedAt?.toISOString() ?? null,
          nextReviewAt: item.nextReviewAt.toISOString(),
        }))}
      />
    </StudentShell>
  );
}
