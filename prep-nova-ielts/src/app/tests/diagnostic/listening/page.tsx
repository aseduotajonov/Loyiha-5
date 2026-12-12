import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListeningTestRunner } from "@/components/listening/listening-test-runner";
import {
  DIAGNOSTIC_MINUTES,
  DIAGNOSTIC_PATHS,
  diagnosticRunPlan,
  getOpenDiagnosticRun,
} from "@/lib/diagnostic-plan";
import { getFullMockListening } from "@/lib/full-mock-session";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Diagnostic · Listening" };

export const dynamic = "force-dynamic";

/** The diagnostic's Listening section: one part from the bank. */
export default async function DiagnosticListeningPage() {
  const session = await requireAuth(DIAGNOSTIC_PATHS.overview);
  const run = await getOpenDiagnosticRun(session.user.id);
  if (!run) redirect(DIAGNOSTIC_PATHS.overview);

  const listening = await getFullMockListening(session.user.id, diagnosticRunPlan(run));
  if (!listening.parts.length) redirect(DIAGNOSTIC_PATHS.overview);

  return (
    <ListeningTestRunner
      mode="practice"
      continuous
      endpoints={{
        save: "/api/diagnostic/attempts",
        submit: "/api/diagnostic/attempts/submit",
      }}
      exitHref={DIAGNOSTIC_PATHS.overview}
      test={{
        id: "diagnostic-listening",
        title: "Diagnostic · Listening",
        durationMinutes: DIAGNOSTIC_MINUTES.LISTENING,
        parts: listening.parts,
      }}
      initialAttemptId={null}
      initialCurrentQuestionIndex={0}
      initialTimeRemainingSec={listening.started ? listening.timeRemainingSec : null}
      initialAnswers={listening.answers}
    />
  );
}
