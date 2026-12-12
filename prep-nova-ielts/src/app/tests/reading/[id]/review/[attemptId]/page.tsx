import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReviewView } from "@/components/results/review-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Reading review" };

export const dynamic = "force-dynamic";

type ReadingReviewPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
  searchParams: Promise<{ status?: string; q?: string }>;
};

export default async function ReadingReviewPage({ params, searchParams }: ReadingReviewPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const filters = await searchParams;
  const attempt = await getReadingResult({ userId: session.user.id, testId: id, attemptId });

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
