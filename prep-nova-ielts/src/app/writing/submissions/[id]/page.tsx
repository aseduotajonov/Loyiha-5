import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  RefreshCw,
  Target,
} from "lucide-react";
import { FullMockReturnBanner } from "@/components/mock/full-mock-return-banner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StudentShell } from "@/components/student/student-shell";
import { writingTaskTypeLabels } from "@/constants/writing";
import {
  getWritingSubmission,
  logWritingCriteriaDiagnostic,
  parseWritingCriteria,
  type WritingEvaluationJson,
} from "@/lib/writing";
import { requireAuth } from "@/lib/rbac";
import { computeWritingTaskBand } from "@/lib/writing-evaluation";

export const metadata: Metadata = { title: "Writing feedback" };

export const dynamic = "force-dynamic";

type WritingSubmissionPageProps = {
  params: Promise<{ id: string }>;
};

export default async function WritingSubmissionPage({ params }: WritingSubmissionPageProps) {
  const session = await requireAuth();
  const { id } = await params;
  const submission = await getWritingSubmission(session.user.id, id);

  if (!submission) notFound();

  const criteriaResult = parseWritingCriteria(
    submission.aiEvaluation,
    submission.writingTask.taskType,
  );
  const criteria = criteriaResult.data;
  const testType = submission.writingTask.section.test.type;
  const isStandalonePractice = testType === "SECTION" || testType === "PRACTICE";
  const actionUrl = getWritingActionUrl({
    testType,
    testId: submission.writingTask.section.test.id,
    taskType: submission.writingTask.taskType,
    writingTaskId: submission.writingTaskId,
  });
  const actionLabel = isStandalonePractice
    ? submission.status === "DRAFT"
      ? "Resume draft"
      : "Practise again"
    : "Return to activity";
  const isDraft = submission.status === "DRAFT";

  if (submission.aiEvaluation && criteriaResult.status !== "valid") {
    logWritingCriteriaDiagnostic({
      submissionId: submission.id,
      evaluationId: submission.aiEvaluation.id,
      result: criteriaResult,
    });
  }

  return (
    <StudentShell
      eyebrow={`${getResultModeLabel(submission.writingTask.section.test.type)} · ${writingTaskTypeLabels[submission.writingTask.taskType]}`}
      title={submission.writingTask.title ?? "Writing response"}
      description="Review the saved response, its estimated criteria, and the next recommended action."
      action={
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="secondary">
            <Link href="/writing/submissions">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Writing history
            </Link>
          </Button>
          <Button asChild>
            <Link href={actionUrl}>{actionLabel}</Link>
          </Button>
        </div>
      }
    >
      <FullMockReturnBanner
        userId={session.user.id}
        itemId={submission.writingTaskId}
      />
      <CompletionReceipt
        status={submission.status}
        submissionId={submission.id}
        wordCount={submission.wordCount ?? 0}
        timeSpentSec={submission.timeSpentSec}
      />

      {criteria ? (
        <WritingFeedback
          criteria={criteria}
          partial={criteriaResult.status === "partial"}
          submissionId={submission.id}
          taskType={submission.writingTask.taskType}
          actionUrl={actionUrl}
          actionLabel={isStandalonePractice ? "Practise this prompt again" : "Return to activity"}
          provider={submission.aiEvaluation?.provider ?? null}
        />
      ) : submission.aiEvaluation ? (
        <FeedbackRecovery submissionId={submission.id} />
      ) : isDraft ? (
        <Card className="state-panel rounded-3xl">
          <CardHeader>
            <CardTitle>This response is still a draft</CardTitle>
            <CardDescription>
              Estimated feedback is created only after you submit the response.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href={actionUrl}>{actionLabel}</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <FeedbackUnavailable submissionId={submission.id} actionUrl={actionUrl} />
      )}

      <section className="grid gap-4" aria-labelledby="answer-review-heading">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-primary">Answer review</p>
          <h2 id="answer-review-heading" className="mt-1 text-xl font-bold tracking-tight text-foreground">
            Prompt and submitted response
          </h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle>Question prompt</CardTitle>
              <CardDescription>
                {submission.writingTask.category ?? "Writing task"} -{" "}
                {submission.writingTask.topic ?? "General"}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4">
              <p className="whitespace-pre-line text-sm leading-6 text-muted-foreground">
                {submission.writingTask.prompt}
              </p>
              {submission.writingTask.imageUrl ? (
                <div className="inset-surface rounded-xl p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={submission.writingTask.imageUrl}
                    alt={`${submission.writingTask.title ?? "Writing task"} visual`}
                    className="max-h-96 w-full rounded-md object-contain"
                  />
                </div>
              ) : null}
              {isStandalonePractice && submission.writingTask.modelAnswer ? (
                <details className="inset-surface rounded-xl p-3 text-sm">
                  <summary className="cursor-pointer font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    Compare with a model answer
                  </summary>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    This is one learning example, not an official or unique correct response.
                  </p>
                  <p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">
                    {submission.writingTask.modelAnswer}
                  </p>
                </details>
              ) : null}
            </CardContent>
          </Card>

          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle>Your response</CardTitle>
              <CardDescription>
                {isDraft ? "Current saved draft." : "Submitted writing content."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="inset-surface whitespace-pre-line rounded-xl p-4 text-sm leading-7">
                {submission.content || "No writing content was saved."}
              </p>
            </CardContent>
          </Card>
        </div>
      </section>

      {criteria?.improvedVersion ? (
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle>Practice rewrite</CardTitle>
            <CardDescription>
              An AI-generated example based on the feedback. Compare choices; do not memorise it as
              a single correct answer.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="inset-surface whitespace-pre-line rounded-xl p-4 text-sm leading-7">
              {criteria.improvedVersion}
            </p>
          </CardContent>
        </Card>
      ) : null}

      {criteria ? (
        <WritingMethodology
          disclaimer={criteria.disclaimer}
          provider={submission.aiEvaluation?.provider ?? null}
        />
      ) : null}
    </StudentShell>
  );
}

function CompletionReceipt({
  status,
  submissionId,
  wordCount,
  timeSpentSec,
}: {
  status: string;
  submissionId: string;
  wordCount: number;
  timeSpentSec: number | null;
}) {
  const isDraft = status === "DRAFT";

  return (
    <section
      aria-labelledby="writing-receipt-title"
      className="rounded-3xl border border-success/25 bg-success-subtle/60 p-5 text-sm text-foreground"
    >
      <div className="flex gap-4">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-success text-white">
          <FileCheck2 className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <h2 id="writing-receipt-title" className="font-semibold text-success">
            {isDraft ? "Draft saved" : "Response received"}
          </h2>
          <p className="mt-1 leading-6">
            {isDraft
              ? "Your response remains editable and has not been evaluated."
              : "Your writing is saved. Any score shown below is a PrepNova practice estimate, not an official IELTS result."}
          </p>
          <dl className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
            <div className="flex gap-1 rounded-full bg-card px-3 py-1">
              <dt>Words:</dt>
              <dd>{wordCount}</dd>
            </div>
            {timeSpentSec ? (
              <div className="flex gap-1 rounded-full bg-card px-3 py-1">
                <dt>Elapsed:</dt>
                <dd>{formatDuration(timeSpentSec)}</dd>
              </div>
            ) : null}
            <div className="flex min-w-0 gap-1 rounded-full bg-card px-3 py-1">
              <dt>Reference:</dt>
              <dd>
                <code className="break-all">{submissionId}</code>
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}

function WritingFeedback({
  criteria,
  partial,
  submissionId,
  taskType,
  actionUrl,
  actionLabel,
  provider,
}: {
  criteria: WritingEvaluationJson;
  partial: boolean;
  submissionId: string;
  taskType: "TASK_1" | "TASK_2";
  actionUrl: string;
  actionLabel: string;
  provider: string | null;
}) {
  const breakdown = getCriterionBreakdown(criteria, taskType);
  const taskBand = computeWritingTaskBand(criteria, taskType);
  const taskName = taskType === "TASK_1" ? "Task 1" : "Task 2";
  const strongest = [...breakdown]
    .filter((item): item is { label: string; score: number } => item.score !== null)
    .sort((a, b) => b.score - a.score)[0];
  const topPriority = firstNonEmpty(criteria.mainProblems);
  const nextAction = firstNonEmpty(criteria.improvementPlan);

  return (
    <section className="grid gap-4" aria-labelledby="writing-result-heading">
      {partial ? (
        <div
          className="flex gap-3 rounded-2xl border border-warning/30 bg-warning-subtle p-4 text-sm text-foreground"
          role="status"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            Some feedback fields were unavailable. Valid feedback is shown below. Submission
            reference: <code className="break-all">{submissionId}</code>.
          </p>
        </div>
      ) : null}

      {provider === "mock" ? (
        <div className="rounded-2xl border border-warning/30 bg-warning-subtle p-4 text-sm leading-6 text-foreground">
          <p className="font-semibold text-warning">Rule-based sample feedback</p>
          <p className="mt-1">
            This response used PrepNova&apos;s limited fallback feedback, not an individual external
            AI review or a human examiner. Treat the estimate as a demonstration only.
          </p>
        </div>
      ) : null}

      <section className="pn-learner-hero pn-tone-orange rounded-[28px] p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-[#a5b4fc]" />
              PrepNova Writing estimate
            </p>
            <h2 id="writing-result-heading" className="sr-only">
              Estimated result
            </h2>
            <p className="mt-5 text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
              Estimated {taskName} band
            </p>
            <p className="mt-1 bg-gradient-to-r from-surface to-[#c7d2fe] bg-clip-text text-7xl font-bold tracking-tight text-transparent">
              {formatBand(taskBand?.band ?? criteria.estimatedBand)}
            </p>
            {taskBand ? (
              <p className="mt-3 max-w-sm rounded-xl border border-white/12 bg-white/[0.07] px-3 py-2 font-mono text-xs leading-5 text-white/80">
                {taskName} = ({taskBand.scores.map((item) => `${item.short} ${item.score.toFixed(1)}`).join(" + ")}) ÷ 4 ={" "}
                {(Math.round(taskBand.mean * 100) / 100).toString()} → <strong className="text-white">{taskBand.band.toFixed(1)}</strong>
              </p>
            ) : null}
            <p className="mt-3 max-w-xs text-xs leading-5 text-white/60">
              Automated practice feedback using IELTS Writing criterion
              categories. Not an official score or a human examiner decision.
            </p>
          </div>
          <dl className="grid gap-3 sm:grid-cols-2">
            {breakdown.map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-white/12 bg-white/[0.07] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <dt className="min-w-0 text-sm font-semibold leading-snug text-white/85">
                    {item.label}
                  </dt>
                  <dd
                    className={
                      item.score == null
                        ? "shrink-0 whitespace-nowrap pt-0.5 text-sm font-semibold text-white/60"
                        : "shrink-0 whitespace-nowrap text-2xl font-bold tabular-nums tracking-tight text-white"
                    }
                  >
                    {item.score == null ? "Not scored" : formatBand(item.score)}
                  </dd>
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#a5b4fc] to-[#f0abfc]"
                    style={{
                      width: `${item.score == null ? 0 : Math.min(100, Math.max(0, (item.score / 9) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-3xl border border-success/25 bg-success-subtle/60 p-5">
          <p className="inline-flex items-center gap-2 font-bold text-success">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            Strongest signal
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground">
            {strongest
              ? `${strongest.label} is the highest estimated criterion at ${strongest.score.toFixed(1)}.`
              : "A strongest criterion could not be identified from the available feedback."}
          </p>
        </div>
        <div className="rounded-3xl border border-warning/25 bg-warning-subtle/60 p-5">
          <p className="inline-flex items-center gap-2 font-bold text-warning">
            <Target className="h-5 w-5" aria-hidden="true" />
            First improvement priority
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground">
            {topPriority ?? "No reliable priority was returned for this response."}
          </p>
        </div>
      </div>

      <Card className="rounded-3xl">
        <CardHeader>
          <CardTitle>Mistake patterns and detailed feedback</CardTitle>
          <CardDescription>
            Use these as review prompts. Automated feedback can miss context or nuance.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          <FeedbackList title="Main patterns" items={criteria.mainProblems} />
          <FeedbackList title="Grammar checks" items={criteria.grammarCorrections} />
          <FeedbackList title="Vocabulary options" items={criteria.vocabularySuggestions} />
          <FeedbackList title="Improvement plan" items={criteria.improvementPlan} />
        </CardContent>
      </Card>

      <section className="grid gap-4 rounded-[28px] pn-learner-hero pn-tone-violet p-6 text-white shadow-[0_18px_40px_rgba(79,70,229,0.25)] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-8 dark:shadow-none">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-white/70">
            Recommended next action
          </p>
          <h3 className="mt-1 text-xl font-bold tracking-tight text-white">
            Apply one change in a fresh response
          </h3>
          <p className="mt-2 text-sm leading-6 text-white/80">
            {nextAction ?? "Review the criterion breakdown, then practise the same prompt again."}
          </p>
        </div>
        <Link
          href={actionUrl}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] dark:bg-white dark:text-[#0d1530]"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </section>
  );
}

function FeedbackList({ title, items }: { title: string; items: unknown }) {
  const safeItems = Array.isArray(items)
    ? items.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
    : [];

  return (
    <div className="grid gap-2">
      <h3 className="font-semibold text-foreground">{title}</h3>
      {safeItems.length ? (
        <ul className="grid gap-2">
          {safeItems.map((item, index) => (
            <li
              key={`${item}-${index}`}
              className="quiet-row flex gap-2 rounded-xl p-3 text-sm leading-6 text-muted-foreground"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">No reliable items were returned.</p>
      )}
    </div>
  );
}

function WritingMethodology({
  disclaimer,
  provider,
}: {
  disclaimer: string;
  provider: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>How this estimate was created</CardTitle>
        <CardDescription>{disclaimer}</CardDescription>
      </CardHeader>
      <CardContent>
        <details className="inset-surface rounded-xl p-4 text-sm leading-6">
          <summary className="cursor-pointer font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Methodology and limitations
          </summary>
          <div className="mt-3 grid gap-3 text-muted-foreground">
            {provider === "mock" ? (
              <p>
                The fallback demonstration uses response length and a small set of generic review
                prompts. It does not assess the response with the depth of an individual AI review
                or a qualified human examiner.
              </p>
            ) : (
              <p>
                PrepNova sends the task prompt and submitted response to its configured feedback
                provider and requests structured observations for Task Achievement or Task Response,
                Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy.
              </p>
            )}
            <p>
              The returned structure is validated before it is stored and displayed. Missing or
              malformed fields are omitted or marked unavailable. The estimate is automated, may be
              incomplete, and must not be treated as an official IELTS result or a substitute for a
              qualified human review.
            </p>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}

function FeedbackRecovery({ submissionId }: { submissionId: string }) {
  const encodedId = encodeURIComponent(submissionId);

  return (
    <Card className="state-panel rounded-3xl">
      <CardHeader>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <div>
            <CardTitle>Feedback could not be displayed</CardTitle>
            <CardDescription className="mt-1">
              Your submitted response is still saved. Reload once, then contact support with the
              reference below if the problem continues.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Submission reference: <code className="break-all">{submissionId}</code>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={`/writing/submissions/${encodedId}`}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload feedback
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/contact?reference=writing-${encodedId}`}>Contact support</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function FeedbackUnavailable({
  submissionId,
  actionUrl,
}: {
  submissionId: string;
  actionUrl: string;
}) {
  const encodedId = encodeURIComponent(submissionId);

  return (
    <Card className="state-panel rounded-3xl">
      <CardHeader>
        <CardTitle>Estimated feedback is unavailable</CardTitle>
        <CardDescription>
          Your response was submitted and remains saved, but no reliable evaluation was stored.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-sm text-muted-foreground">
          Reference: <code className="break-all">{submissionId}</code>
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link href={actionUrl}>Return to activity</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/contact?reference=writing-${encodedId}`}>Ask for help</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function getCriterionBreakdown(criteria: WritingEvaluationJson, taskType: "TASK_1" | "TASK_2") {
  return [
    {
      label: taskType === "TASK_1" ? "Task Achievement" : "Task Response",
      score: taskType === "TASK_1" ? criteria.taskAchievement : criteria.taskResponse,
    },
    { label: "Coherence and Cohesion", score: criteria.coherenceAndCohesion },
    { label: "Lexical Resource", score: criteria.lexicalResource },
    {
      label: "Grammatical Range and Accuracy",
      score: criteria.grammaticalRangeAndAccuracy,
    },
  ];
}

function firstNonEmpty(items: unknown) {
  return Array.isArray(items)
    ? (items.find((item): item is string => typeof item === "string" && Boolean(item.trim())) ??
        null)
    : null;
}

function formatBand(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "Unavailable";
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}

function getResultModeLabel(testType: string) {
  if (testType === "DIAGNOSTIC") return "Diagnostic estimate";
  if (testType === "FULL") return "Full Skills Practice estimate";
  return "Practice estimate";
}

function getWritingActionUrl(input: {
  testType: string;
  testId: string;
  taskType: "TASK_1" | "TASK_2";
  writingTaskId: string;
}) {
  if (input.testType === "DIAGNOSTIC") {
    return `/tests/diagnostic/${encodeURIComponent(input.testId)}`;
  }
  if (input.testType === "FULL") {
    return `/full-mock/${encodeURIComponent(input.testId)}`;
  }
  const taskPath = input.taskType === "TASK_1" ? "task-1" : "task-2";
  return `/writing/${taskPath}?taskId=${encodeURIComponent(input.writingTaskId)}`;
}
