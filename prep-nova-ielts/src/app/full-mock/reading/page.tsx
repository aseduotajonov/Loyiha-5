import { redirect } from "next/navigation";
import { ReadingTestRunner } from "@/components/reading/reading-test-runner";
import {
  FULL_MOCK_MINUTES,
  getFullMockReading,
  readFullMockPlan,
} from "@/lib/full-mock-session";
import { requirePlanEntitlement } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/** The full mock's Reading section: all three passages as one test. */
export default async function FullMockReadingPage() {
  const { session } = await requirePlanEntitlement("fullMockTests");
  const plan = await readFullMockPlan();
  if (!plan) redirect("/full-mock");

  const reading = await getFullMockReading(session.user.id, plan);
  if (!reading.passages.length) redirect("/full-mock");

  return (
    <ReadingTestRunner
      mode="practice"
      endpoints={{
        save: "/api/full-mock/attempts",
        submit: "/api/full-mock/attempts/submit",
      }}
      exitHref="/full-mock"
      test={{
        id: "full-mock-reading",
        title: "Full mock · Reading",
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
