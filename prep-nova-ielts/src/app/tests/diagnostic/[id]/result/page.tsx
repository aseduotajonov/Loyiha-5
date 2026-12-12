import type { Metadata } from "next";
import { TestType } from "@prisma/client";
import { notFound } from "next/navigation";
import { MockResultView } from "@/components/mock/mock-result-view";
import { getMockResult } from "@/lib/mock-tests";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Diagnostic result" };

export const dynamic = "force-dynamic";

type DiagnosticResultPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ attemptId?: string }>;
};

export default async function DiagnosticResultPage({
  params,
  searchParams,
}: DiagnosticResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const { attemptId } = await searchParams;
  const attempt = await getMockResult({
    userId: session.user.id,
    testId: id,
    attemptId,
    type: TestType.DIAGNOSTIC,
  });

  if (!attempt?.result) notFound();

  return (
    <MockResultView
      title={attempt.test.title}
      modeLabel="Mini diagnostic result"
      result={{
        attemptId: attempt.id,
        bandScore: attempt.result.bandScore,
        listeningScore: attempt.result.listeningScore,
        readingScore: attempt.result.readingScore,
        writingScore: attempt.result.writingScore,
        speakingScore: attempt.result.speakingScore,
        totalScore: attempt.result.totalScore,
        summary: attempt.result.summary,
        strongAreas: attempt.result.strongAreas,
        weakAreas: attempt.result.weakAreas,
        recommendations: attempt.result.recommendations,
      }}
      retakeHref={`/tests/diagnostic/${attempt.testId}`}
      showUpgradeCta
    />
  );
}
