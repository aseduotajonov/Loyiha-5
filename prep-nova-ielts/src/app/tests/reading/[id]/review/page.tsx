import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getLatestReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Reading review" };

export const dynamic = "force-dynamic";

type ReadingLatestReviewPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ReadingLatestReviewPage({ params, searchParams }: ReadingLatestReviewPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const filters = await searchParams;
  const attempt = await getLatestReadingResult({ userId: session.user.id, testId: id });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ReviewView
      skill="Reading"
      sectionLabel="Passage"
      questionTypeLabels={readingQuestionTypeLabels}
      analysis={buildAttemptAnalysis(attempt, 60)}
      initialFilter={filters.status}
      initialQuestion={filters.q}
    />
  );
}
