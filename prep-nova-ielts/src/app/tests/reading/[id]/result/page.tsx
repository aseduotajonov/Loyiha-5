import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FullMockReturnBanner } from "@/components/mock/full-mock-return-banner";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { readingQuestionTypeLabels } from "@/constants/reading";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getLatestReadingResult } from "@/lib/reading";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Reading result" };

export const dynamic = "force-dynamic";

type ReadingLatestResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReadingLatestResultPage({ params }: ReadingLatestResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const attempt = await getLatestReadingResult({ userId: session.user.id, testId: id });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ResultSummaryView
      skill="Reading"
      sectionLabel="Passage"
      questionTypeLabels={readingQuestionTypeLabels}
      banner={<FullMockReturnBanner userId={session.user.id} itemId={id} />}
      analysis={buildAttemptAnalysis(attempt, 60)}
    />
  );
}
