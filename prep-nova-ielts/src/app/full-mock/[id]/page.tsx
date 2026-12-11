import type { Metadata } from "next";
import { TestType } from "@prisma/client";
import { notFound } from "next/navigation";
import { MockTestRunner } from "@/components/mock/mock-test-runner";
import {
  serializeMockRunnerAttempt,
  serializeMockRunnerTest,
} from "@/lib/mock-runner-serialization";
import { toFullSkillsPracticeLabel } from "@/lib/mock-labels";
import { getMockTestForRunner } from "@/lib/mock-tests";
import { requirePlanEntitlement } from "@/lib/rbac";

export const metadata: Metadata = { title: "Full mock test" };

export const dynamic = "force-dynamic";

type FullMockAttemptPageProps = {
  params: Promise<{ id: string }>;
};

export default async function FullMockAttemptPage({ params }: FullMockAttemptPageProps) {
  const { session } = await requirePlanEntitlement("fullMockTests");
  const { id } = await params;
  const { test, attempt } = await getMockTestForRunner({
    testId: id,
    userId: session.user.id,
    type: TestType.FULL,
  });

  if (!test || !attempt) notFound();

  const serializedTest = serializeMockRunnerTest(test);

  return (
    <MockTestRunner
      mode="full"
      resultBaseUrl={`/full-mock/${test.id}/result`}
      test={{
        ...serializedTest,
        title: toFullSkillsPracticeLabel(serializedTest.title),
        description: serializedTest.description
          ? toFullSkillsPracticeLabel(serializedTest.description)
          : null,
      }}
      initialAttempt={serializeMockRunnerAttempt(attempt)}
    />
  );
}
