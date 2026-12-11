import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FullMockReturnBanner } from "@/components/mock/full-mock-return-banner";
import { ResultSummaryView } from "@/components/results/result-summary-view";
import { listeningQuestionTypeLabels } from "@/constants/listening";
import { buildAttemptAnalysis } from "@/lib/attempt-analysis";
import { getListeningResult } from "@/lib/listening";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Listening result" };

export const dynamic = "force-dynamic";

type ListeningResultPageProps = {
  params: Promise<{ id: string; attemptId: string }>;
};

export default async function ListeningResultPage({ params }: ListeningResultPageProps) {
  const session = await requireAuth();
  const { id, attemptId } = await params;
  const attempt = await getListeningResult({ userId: session.user.id, testId: id, attemptId });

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
