import type { Metadata } from "next";
import { TestType } from "@prisma/client";
import { notFound } from "next/navigation";
import { MockResultView } from "@/components/mock/mock-result-view";
import { toFullSkillsPracticeLabel } from "@/lib/mock-labels";
import { getMockResult } from "@/lib/mock-tests";
import { requirePlanEntitlement } from "@/lib/rbac";

export const metadata: Metadata = { title: "Full mock result" };

export const dynamic = "force-dynamic";

type FullMockResultPageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ attemptId?: string }>;
};

export default async function FullMockResultPage({
  params,
  searchParams,
}: FullMockResultPageProps) {
  const { session } = await requirePlanEntitlement("fullMockTests");
  const { id } = await params;
  const { attemptId } = await searchParams;
  const attempt = await getMockResult({
    userId: session.user.id,
    testId: id,
    attemptId,
    type: TestType.FULL,
  });

  if (!attempt?.result) notFound();

  return (
    <MockResultView
      title={toFullSkillsPracticeLabel(attempt.test.title)}
      modeLabel="Full skills practice result"
      result={{
        attemptId: attempt.id,
        bandScore: attempt.result.bandScore,
        listeningScore: attempt.result.listeningScore,
        readingScore: attempt.result.readingScore,
        writingScore: attempt.result.writingScore,
        speakingScore: attempt.result.speakingScore,
        totalScore: attempt.result.totalScore,
        summary: attempt.result.summary ? toFullSkillsPracticeLabel(attempt.result.summary) : null,
        strongAreas: attempt.result.strongAreas.map(toFullSkillsPracticeLabel),
        weakAreas: attempt.result.weakAreas.map(toFullSkillsPracticeLabel),
        recommendations: attempt.result.recommendations.map(toFullSkillsPracticeLabel),
      }}
      retakeHref={`/full-mock/${attempt.testId}`}
      downloadHref={`/api/mock/attempts/${attempt.id}/report?premium=1`}
    />
  );
}
