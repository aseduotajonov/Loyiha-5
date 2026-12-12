import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ReadingTestRunner } from "@/components/reading/reading-test-runner";
import {
  DIAGNOSTIC_MINUTES,
  DIAGNOSTIC_PATHS,
  diagnosticRunPlan,
  getOpenDiagnosticRun,
} from "@/lib/diagnostic-plan";
import { getFullMockReading } from "@/lib/full-mock-session";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Diagnostic · Reading" };

export const dynamic = "force-dynamic";

/** The diagnostic's Reading section: one passage from the bank. */
export default async function DiagnosticReadingPage() {
  const session = await requireAuth(DIAGNOSTIC_PATHS.overview);
  const run = await getOpenDiagnosticRun(session.user.id);
  if (!run) redirect(DIAGNOSTIC_PATHS.overview);

  const reading = await getFullMockReading(session.user.id, diagnosticRunPlan(run));
  if (!reading.passages.length) redirect(DIAGNOSTIC_PATHS.overview);

  return (
    <ReadingTestRunner
      mode="practice"
      endpoints={{
        save: "/api/diagnostic/attempts",
        submit: "/api/diagnostic/attempts/submit",
      }}
      exitHref={DIAGNOSTIC_PATHS.overview}
      test={{
        id: "diagnostic-reading",
        title: "Diagnostic · Reading",
        durationMinutes: DIAGNOSTIC_MINUTES.READING,
        passages: reading.passages,
      }}
      initialAttemptId={null}
      initialCurrentQuestionIndex={0}
      initialTimeRemainingSec={reading.started ? reading.timeRemainingSec : null}
      initialAnswers={reading.answers}
    />
  );
}
