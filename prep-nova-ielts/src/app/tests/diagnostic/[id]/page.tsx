import type { Metadata } from "next";
import { TestType } from "@prisma/client";
import { notFound, redirect } from "next/navigation";
import { MockTestRunner } from "@/components/mock/mock-test-runner";
import {
  serializeMockRunnerAttempt,
  serializeMockRunnerTest,
} from "@/lib/mock-runner-serialization";
import { getMockTestForRunner } from "@/lib/mock-tests";
import { requireAuth } from "@/lib/rbac";
import { PlanAccessError } from "@/lib/subscription";

export const metadata: Metadata = { title: "Diagnostic test" };

export const dynamic = "force-dynamic";

type DiagnosticAttemptPageProps = {
  params: Promise<{ id: string }>;
};

export default async function DiagnosticAttemptPage({ params }: DiagnosticAttemptPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  let data: Awaited<ReturnType<typeof getMockTestForRunner>>;

  try {
    data = await getMockTestForRunner({
      testId: id,
      userId: session.user.id,
      type: TestType.DIAGNOSTIC,
    });
  } catch (error) {
    if (error instanceof PlanAccessError) redirect("/pricing?required=miniMocksMonthly");
    throw error;
  }

  if (!data.test || !data.attempt) notFound();

  return (
    <MockTestRunner
      mode="diagnostic"
      resultBaseUrl={`/tests/diagnostic/${data.test.id}/result`}
      test={serializeMockRunnerTest(data.test)}
      initialAttempt={serializeMockRunnerAttempt(data.attempt)}
    />
  );
}
