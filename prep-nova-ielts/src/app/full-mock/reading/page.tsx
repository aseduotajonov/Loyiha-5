import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReadingTestRunner } from "@/components/reading/reading-test-runner";
import {
  FULL_MOCK_MINUTES,
  getFullMockReading,
  readFullMockPlan,
} from "@/lib/full-mock-session";
import {
  fullMockOverviewHref,
  parseFullMockScope,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Full mock · Reading" };

export const dynamic = "force-dynamic";

/** The full mock's Reading section: all three passages as one test. */
export default async function FullMockReadingPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await requireAuth("/full-mock");
  // ?type=reading: the Reading mock on its own; otherwise the full mock's section.
  const scope =
    parseFullMockScope((await searchParams).type) === "READING" ? "READING" : "FULL";
  const overview = fullMockOverviewHref(scope);
  const plan = await readFullMockPlan(session.user.id, scope);
  if (!plan) redirect(overview);

  const reading = await getFullMockReading(session.user.id, plan);
  if (!reading.passages.length) redirect(overview);

  return (
    <ReadingTestRunner
      mode="practice"
      endpoints={{
        save: "/api/full-mock/attempts",
        submit: "/api/full-mock/attempts/submit",
      }}
      exitHref={overview}
      test={{
        id: scope === "FULL" ? "full-mock-reading" : "reading-mock",
        title: scope === "FULL" ? "Full mock · Reading" : "Reading mock",
        durationMinutes: FULL_MOCK_MINUTES.READING,
        passages: reading.passages,
      }}
      initialAttemptId={null}
      initialCurrentQuestionIndex={0}
      initialTimeRemainingSec={reading.started ? reading.timeRemainingSec : null}
      initialAnswers={reading.answers}
    />
  );
}
