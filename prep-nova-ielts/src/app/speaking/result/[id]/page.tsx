import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2, Mic2, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StudentShell } from "@/components/student/student-shell";
import { speakingDisclaimer, speakingPartLabels } from "@/constants/speaking";
import {
  getSpeakingAudioPlaybackUrl,
  getSpeakingSubmission,
  parseSpeakingCriteria,
} from "@/lib/speaking";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Speaking result" };

export const dynamic = "force-dynamic";

type SpeakingResultPageProps = {
  params: Promise<{ id: string }>;
};

export default async function SpeakingResultPage({ params }: SpeakingResultPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const submission = await getSpeakingSubmission(session.user.id, id);

  if (!submission) notFound();
  const criteria = parseSpeakingCriteria(submission.aiEvaluation);
  const question = submission.speakingQuestion;

  return (
    <StudentShell
      eyebrow={`${speakingPartLabels[question.part]} result`}
      title={question.title ?? "Speaking practice result"}
      description={`${question.topic ?? "General"}${submission.durationSec ? ` · ${formatDuration(submission.durationSec)}` : ""}`}
      action={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link href="/speaking">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              History
            </Link>
          </Button>
          <Button asChild>
            <Link href="/speaking/practice">
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Practice again
            </Link>
          </Button>
        </div>
      }
    >
      <section className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <Card className="rounded-[20px]">
          <CardHeader>
            <CardTitle>Practice prompt</CardTitle>
            <CardDescription>{speakingPartLabels[question.part]}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">
              {question.prompt}
            </p>
            {question.cuePoints.length ? (
              <ul className="grid gap-2 border-t border-border pt-4 text-sm text-muted-foreground">
                {question.cuePoints.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    {point}
                  </li>
                ))}
              </ul>
            ) : null}
            {question.sampleAnswer ? (
              <details className="inset-surface rounded-xl p-3 text-sm">
                <summary className="cursor-pointer font-medium text-foreground">
                  Sample answer
                </summary>
                <p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">
                  {question.sampleAnswer}
                </p>
              </details>
            ) : null}
          </CardContent>
        </Card>

        <Card className="rounded-[20px]">
          <CardHeader>
            <CardTitle>Your answer</CardTitle>
            <CardDescription>
              Saved recording and {submission.transcriptSource.toLowerCase()} transcript.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {submission.audioUrl ? (
              <audio
                className="w-full"
                controls
                preload="metadata"
                src={getSpeakingAudioPlaybackUrl(submission.id)}
              />
            ) : (
              <p className="text-sm text-muted-foreground">No audio recording was attached.</p>
            )}
            <p className="inset-surface min-h-32 whitespace-pre-line rounded-xl p-4 text-sm leading-7">
              {submission.transcript || "No transcript was saved for this answer."}
            </p>
          </CardContent>
        </Card>
      </section>

      {criteria ? (
        <section className="grid gap-4">
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle>Speaking feedback</CardTitle>
                  <CardDescription>{criteria.assessmentBasis}</CardDescription>
                </div>
                <Mic2 className="h-6 w-6 shrink-0 text-primary" aria-hidden="true" />
              </div>
            </CardHeader>
            <CardContent className="grid gap-6">
              <div className="inset-surface grid overflow-hidden rounded-xl sm:grid-cols-2 lg:grid-cols-6">
                <Metric title="Estimated band" value={criteria.estimatedBand.toFixed(1)} />
                <Metric title="Fluency" value={criteria.fluencyAndCoherence.toFixed(1)} />
                <Metric title="Lexical" value={criteria.lexicalResource.toFixed(1)} />
                <Metric title="Grammar" value={criteria.grammaticalRangeAndAccuracy.toFixed(1)} />
                <Metric
                  title="Pronunciation"
                  value={
                    criteria.pronunciationEstimate > 0
                      ? criteria.pronunciationEstimate.toFixed(1)
                      : "Not rated"
                  }
                />
                <Metric title="Relevance" value={criteria.answerRelevance.toFixed(1)} />
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <FeedbackList title="Strengths" items={criteria.strengths} tone="positive" />
                <FeedbackList title="Main problems" items={criteria.mainProblems} />
                <FeedbackList title="Pauses" items={criteria.pauses} />
                <FeedbackList title="Repetition" items={criteria.repetition} />
                <FeedbackList title="Vocabulary range" items={criteria.vocabularyRange} />
                <div className="grid content-start gap-2">
                  <p className="font-medium text-foreground">Next practice recommendation</p>
                  <p className="quiet-row rounded-xl p-3 text-sm leading-6 text-muted-foreground">
                    {criteria.nextPracticeRecommendation}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Suggested better answer</CardTitle>
              <CardDescription>
                A model for structure and language, not a script to memorise.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="inset-surface whitespace-pre-line rounded-xl p-4 text-sm leading-7">
                {criteria.suggestedBetterAnswer}
              </p>
            </CardContent>
          </Card>
        </section>
      ) : (
        <Card>
          <CardContent className="flex gap-3 p-6 text-sm text-muted-foreground">
            <AlertCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p>
              This answer was saved without AI feedback. The monthly allowance may have been
              reached, but the recording and transcript remain available in speaking history.
            </p>
          </CardContent>
        </Card>
      )}

      {submission.aiEvaluation?.provider === "mock" ? (
        <div className="inset-surface rounded-xl p-4 text-sm text-muted-foreground">
          Mock mode generated this feedback from transcript and timing heuristics. Add
          `OPENAI_API_KEY` to `.env` and restart the server to enable automatic transcription and
          model-generated feedback.
        </div>
      ) : null}

      <p className="border-t border-border pt-5 text-xs leading-5 text-muted-foreground">
        {speakingDisclaimer}
      </p>
    </StudentShell>
  );
}

function Metric({ title, value }: { title: string; value: string }) {
  return (
    <div className="min-h-24 border-b border-r border-border/60 p-3 last:border-r-0 lg:border-b-0">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

function FeedbackList({
  title,
  items,
  tone = "neutral",
}: {
  title: string;
  items: string[];
  tone?: "neutral" | "positive";
}) {
  return (
    <div className="grid content-start gap-2">
      <p className="font-medium text-foreground">{title}</p>
      {items.length ? (
        items.map((item) => (
          <p
            key={item}
            className="quiet-row flex gap-2 rounded-xl p-3 text-sm leading-6 text-muted-foreground"
          >
            {tone === "positive" ? (
              <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            ) : (
              <AlertCircle className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            )}
            {item}
          </p>
        ))
      ) : (
        <p className="text-sm text-muted-foreground">No items returned.</p>
      )}
    </div>
  );
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}
