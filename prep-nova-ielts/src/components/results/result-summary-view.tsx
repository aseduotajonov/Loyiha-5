import Link from "next/link";
import { BarChart3, CheckCircle2, RotateCcw, Search, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type ResultStatus = "SKIPPED" | "CORRECT" | "INCORRECT";

export type ResultSection = {
  id: string;
  title: string;
  order: number;
  questions: {
    id: string;
    questionType: string;
  }[];
};

export type ResultAnswer = {
  questionId: string;
  textAnswer?: string | null;
  selectedOptionId?: string | null;
  isCorrect?: boolean | null;
};

type ResultSummaryViewProps = {
  skillLabel: "Listening" | "Reading";
  testId: string;
  attemptId: string;
  testTitle: string;
  durationMinutes: number;
  timeRemainingSec: number | null;
  totalScore: number;
  bandScore: number | null;
  summary?: string | null;
  sections: ResultSection[];
  answers: ResultAnswer[];
  questionTypeLabels: Record<string, string>;
  sectionLabel: string;
};

export function ResultSummaryView({
  skillLabel,
  testId,
  attemptId,
  testTitle,
  durationMinutes,
  timeRemainingSec,
  totalScore,
  bandScore,
  summary,
  sections,
  answers,
  questionTypeLabels,
  sectionLabel,
}: ResultSummaryViewProps) {
  const questions = sections.flatMap((section) =>
    section.questions.map((question) => ({ ...question, section })),
  );
  const answersByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const rows = questions.map((question) => {
    const answer = answersByQuestion.get(question.id);
    return {
      question,
      answer,
      status: getQuestionStatus(answer),
    };
  });
  const correct = rows.filter((row) => row.status === "CORRECT").length;
  const incorrect = rows.filter((row) => row.status === "INCORRECT").length;
  const skipped = rows.filter((row) => row.status === "SKIPPED").length;
  const timeSpent = formatDuration(Math.max(durationMinutes * 60 - (timeRemainingSec ?? 0), 0));
  const typeStats = buildTypeStats(rows);
  const sectionStats = buildSectionStats(rows);
  const weakAreas = buildWeakAreas(typeStats, sectionStats, questionTypeLabels, sectionLabel);
  const skillPath = skillLabel.toLowerCase();

  return (
    <div className="relative min-h-screen">
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="learner-page-header flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">{skillLabel} result</p>
            <h1 className="mt-1 text-3xl font-semibold text-foreground">{testTitle}</h1>
            <p className="mt-2 max-w-3xl text-muted-foreground">
              {summary ??
                `${skillLabel} raw score ${totalScore}/${questions.length}. Estimated band ${
                  bandScore?.toFixed(1) ?? "not scored"
                }.`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/tests/${skillPath}/${testId}/review`}>
                <Search className="h-4 w-4" aria-hidden="true" />
                Review Answers
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/tests/${skillPath}/${testId}`}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retake Test
              </Link>
            </Button>
          </div>
        </div>

        <section className="action-spotlight glass-panel grid overflow-hidden rounded-[24px] border sm:grid-cols-[1.05fr_1.95fr]">
          <div className="flex items-center gap-5 border-b border-white/70 p-6 sm:border-b-0 sm:border-r sm:p-8">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-primary-subtle text-primary">
              <BarChart3 className="h-7 w-7" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.1em] text-primary">
                Estimated band
              </p>
              <p className="mt-1 text-5xl font-bold tracking-tight text-foreground">
                {bandScore?.toFixed(1) ?? "—"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Raw score {totalScore}/{questions.length}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-y divide-border/60 sm:grid-cols-4 sm:divide-y-0">
            <ResultFact title="Correct" value={correct} icon={CheckCircle2} />
            <ResultFact title="Wrong" value={incorrect} icon={XCircle} tone="destructive" />
            <ResultFact title="Skipped" value={skipped} icon={Search} />
            <ResultFact title="Time spent" value={timeSpent} icon={BarChart3} />
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-2">
          <AccuracyCard
            title="Accuracy by question type"
            description={`Based on the question types in this ${skillLabel.toLowerCase()} test.`}
            stats={typeStats.map((stat) => ({
              ...stat,
              label: questionTypeLabels[stat.key] ?? stat.key,
            }))}
          />
          <AccuracyCard
            title={`Accuracy by ${sectionLabel.toLowerCase()}`}
            description={`Breakdown across each ${sectionLabel.toLowerCase()} in the test.`}
            stats={sectionStats.map((stat) => ({ ...stat, label: stat.key }))}
          />
        </section>

        <Card>
          <CardHeader>
            <CardTitle>Weak areas</CardTitle>
            <CardDescription>Lowest accuracy areas from this result.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {weakAreas.length ? (
              weakAreas.map((area) => (
                <div key={area.label} className="quiet-row rounded-xl p-3 text-sm">
                  <p className="font-medium text-foreground">{area.label}</p>
                  <p className="text-muted-foreground">
                    {area.correct}/{area.total} correct, {area.accuracy}% accuracy
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                No clear weak area found. Review marked or skipped questions first.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="action-spotlight">
          <CardHeader>
            <CardTitle>Recommended next practice</CardTitle>
            <CardDescription>
              Start with the weakest area, then retake this practice test under timed conditions.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={`/tests/${skillPath}/${testId}/review?status=INCORRECT`}>
                Review mistakes
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/tests/${skillPath}/${testId}/review?status=SKIPPED`}>
                Review skipped
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link href={`/tests/${skillPath}`}>More {skillLabel.toLowerCase()} tests</Link>
            </Button>
            <Button asChild>
              <Link href={`/tests/${skillPath}/${testId}`}>Retake test</Link>
            </Button>
          </CardContent>
        </Card>

        <p className="text-xs text-muted-foreground">Attempt ID: {attemptId}</p>
      </main>
    </div>
  );
}

function ResultFact({
  title,
  value,
  icon: Icon,
  tone = "primary",
}: {
  title: string;
  value: string | number;
  icon: typeof BarChart3;
  tone?: "primary" | "destructive";
}) {
  return (
    <div className="flex min-h-28 flex-col justify-center p-4 sm:p-5">
      <Icon
        className={`h-4 w-4 ${tone === "destructive" ? "text-destructive" : "text-primary"}`}
        aria-hidden="true"
      />
      <p className="mt-2 text-xs font-medium text-muted-foreground">{title}</p>
      <p className="mt-1 text-xl font-bold text-foreground">{value}</p>
    </div>
  );
}

function AccuracyCard({
  title,
  description,
  stats,
}: {
  title: string;
  description: string;
  stats: { key: string; label: string; correct: number; total: number; accuracy: number }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {stats.map((stat) => (
          <div key={stat.key} className="quiet-row grid gap-2 rounded-xl p-3">
            <div className="flex justify-between gap-3 text-sm">
              <span className="font-medium text-foreground">{stat.label}</span>
              <span className="text-muted-foreground">
                {stat.correct}/{stat.total}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${stat.accuracy}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function getQuestionStatus(answer: ResultAnswer | undefined): ResultStatus {
  if (!answer?.textAnswer && !answer?.selectedOptionId) return "SKIPPED";
  return answer.isCorrect ? "CORRECT" : "INCORRECT";
}

function buildTypeStats(rows: { question: { questionType: string }; status: ResultStatus }[]) {
  const stats = new Map<
    string,
    { key: string; correct: number; total: number; accuracy: number }
  >();

  for (const row of rows) {
    const current = stats.get(row.question.questionType) ?? {
      key: row.question.questionType,
      correct: 0,
      total: 0,
      accuracy: 0,
    };
    current.total += 1;
    if (row.status === "CORRECT") current.correct += 1;
    current.accuracy = Math.round((current.correct / current.total) * 100);
    stats.set(row.question.questionType, current);
  }

  return [...stats.values()];
}

function buildSectionStats(
  rows: { question: { section: { title: string; order: number } }; status: ResultStatus }[],
) {
  const stats = new Map<
    string,
    { key: string; correct: number; total: number; accuracy: number }
  >();

  for (const row of rows) {
    const key = `${row.question.section.order}. ${row.question.section.title}`;
    const current = stats.get(key) ?? { key, correct: 0, total: 0, accuracy: 0 };
    current.total += 1;
    if (row.status === "CORRECT") current.correct += 1;
    current.accuracy = Math.round((current.correct / current.total) * 100);
    stats.set(key, current);
  }

  return [...stats.values()];
}

function buildWeakAreas(
  typeStats: { key: string; correct: number; total: number; accuracy: number }[],
  sectionStats: { key: string; correct: number; total: number; accuracy: number }[],
  labels: Record<string, string>,
  sectionLabel: string,
) {
  return [
    ...typeStats.map((stat) => ({ ...stat, label: labels[stat.key] ?? stat.key })),
    ...sectionStats.map((stat) => ({ ...stat, label: `${sectionLabel}: ${stat.key}` })),
  ]
    .filter((stat) => stat.total > 0 && stat.accuracy < 80)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 4);
}

function formatDuration(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes}m ${remaining}s`;
}
