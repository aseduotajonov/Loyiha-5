import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListeningTestRunner } from "@/components/listening/listening-test-runner";
import {
  FULL_MOCK_MINUTES,
  getFullMockListening,
  readFullMockPlan,
} from "@/lib/full-mock-session";
import {
  fullMockOverviewHref,
  parseFullMockScope,
} from "@/lib/full-mock-plan";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Full mock · Listening" };

export const dynamic = "force-dynamic";

/** The full mock's Listening section: all four parts as one 40-question test. */
export default async function FullMockListeningPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const session = await requireAuth("/full-mock");
  // ?type=listening: the Listening mock on its own; otherwise the full mock's section.
  const scope =
    parseFullMockScope((await searchParams).type) === "LISTENING" ? "LISTENING" : "FULL";
  const overview = fullMockOverviewHref(scope);
  const plan = await readFullMockPlan(session.user.id, scope);
  if (!plan) redirect(overview);

  const listening = await getFullMockListening(session.user.id, plan);
  if (!listening.parts.length) redirect(overview);

  return (
    <ListeningTestRunner
      mode="practice"
      continuous
      endpoints={{
        save: "/api/full-mock/attempts",
        submit: "/api/full-mock/attempts/submit",
      }}
      exitHref={overview}
      test={{
        id: scope === "FULL" ? "full-mock-listening" : "listening-mock",
        title: scope === "FULL" ? "Full mock · Listening" : "Listening mock",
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
