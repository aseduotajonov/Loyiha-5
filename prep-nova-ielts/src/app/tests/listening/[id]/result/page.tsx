import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FullMockReturnBanner } from "@/components/mock/full-mock-return-banner";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getLatestListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening result" };

export const dynamic = "force-dynamic";

type ListeningLatestResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function ListeningLatestResultPage({ params }: ListeningLatestResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const attempt = await getLatestListeningResult({ userId: session.user.id, testId: id });

  if (!attempt?.result) {
    notFound();
  }

  return (
    <ResultSummaryView
      skill="Listening"
      sectionLabel="Part"
      questionTypeLabels={listeningQuestionTypeLabels}
      banner={<FullMockReturnBanner userId={session.user.id} itemId={id} />}
      analysis={buildAttemptAnalysis(attempt, 30)}
    />
  );
}
