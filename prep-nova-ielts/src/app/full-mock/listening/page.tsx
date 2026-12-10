import { redirect } from "next/navigation";
import { ListeningTestRunner } from "@/components/listening/listening-test-runner";
import {
  FULL_MOCK_MINUTES,
  getFullMockListening,
  readFullMockPlan,
} from "@/lib/full-mock-session";
import { requirePlanEntitlement } from "@/lib/rbac";

export const dynamic = "force-dynamic";

/** The full mock's Listening section: all four parts as one 40-question test. */
export default async function FullMockListeningPage() {
  const { session } = await requirePlanEntitlement("fullMockTests");
  const plan = await readFullMockPlan();
  if (!plan) redirect("/full-mock");

  const listening = await getFullMockListening(session.user.id, plan);
  if (!listening.parts.length) redirect("/full-mock");

  return (
    <ListeningTestRunner
      mode="practice"
      continuous
      endpoints={{
        save: "/api/full-mock/attempts",
        submit: "/api/full-mock/attempts/submit",
      }}
      exitHref="/full-mock"
      test={{
        id: "full-mock-listening",
        title: "Full mock · Listening",
        durationMinutes: FULL_MOCK_MINUTES.LISTENING,
        parts: listening.parts,
      }}
      initialAttemptId={null}
      initialCurrentQuestionIndex={0}
      initialTimeRemainingSec={listening.started ? listening.timeRemainingSec : null}
      initialAnswers={listening.answers}
    />
  );
}
