import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening review" };

export const dynamic = "force-dynamic";

type ListeningReviewPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ListeningReviewPage({ params, searchParams }: ListeningReviewPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const filters = await searchParams;
  const attempt = await getListeningResult({ userId: session.user.id, testId: id, attemptId });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ReviewView
      skill="Listening"
      sectionLabel="Part"
      questionTypeLabels={listeningQuestionTypeLabels}
      analysis={buildAttemptAnalysis(attempt, 30)}
      initialFilter={filters.status}
      initialQuestion={filters.q}
    />
  );
}
