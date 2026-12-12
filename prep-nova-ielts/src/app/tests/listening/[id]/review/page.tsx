import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getLatestListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening review" };

export const dynamic = "force-dynamic";

type ListeningLatestReviewPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ListeningLatestReviewPage({ params, searchParams }: ListeningLatestReviewPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const filters = await searchParams;
  const attempt = await getLatestListeningResult({ userId: session.user.id, testId: id });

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
