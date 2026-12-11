import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Circle,
  Clock3,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { NumberBadge } from "@/components/results/number-badge";
import { estimateListeningBand } from "@/lib/listening";
import { estimateReadingBand } from "@/lib/reading";
import {
  answerStatus,
  formatCorrectAnswer,
  formatDuration,
  formatUserAnswer,
  type AnalysisSkill,
  type AnswerStatus,
  type AttemptAnalysis,
} from "@/lib/attempt-analysis";

type ResultSummaryViewProps = {
  skill: AnalysisSkill;
  analysis: AttemptAnalysis;
  questionTypeLabels: Record<string, string>;
  sectionLabel: string;
  /** Optional block shown above the result, e.g. full mock progress. */
  banner?: React.ReactNode;
};

type Stat = { key: string; label: string; correct: number; total: number; accuracy: number };

export function ResultSummaryView({
  skill,
  analysis,
  questionTypeLabels,
  sectionLabel,
  banner,
}: ResultSummaryViewProps) {
  const skillPath = skill.toLowerCase();
  const reviewUrl = `/tests/${skillPath}/${analysis.testId}/review/${analysis.attemptId}`;
  const answersByQuestion = new Map(analysis.answers.map((answer) => [answer.questionId, answer]));
  const sections = analysis.sections.map((section) => {
    const rows = section.questions.map((question) => {
      const answer = answersByQuestion.get(question.id);
      return { question, answer, status: answerStatus(answer) };
    });
    return { section, rows, correct: rows.filter((row) => row.status === "CORRECT").length };
  });
  const rows = sections.flatMap((section) => section.rows);
  const total = rows.length;
  // Band tables are for 40 questions. A single part or passage is scaled up so it
  // still gets an indicative band, labelled as such.
  const scaledBand =
    analysis.bandScore === null && total > 0 && total < 40
      ? (skillPath === "listening" ? estimateListeningBand : estimateReadingBand)(
          Math.round((analysis.totalScore / total) * 40),
        )
      : null;
  const bandValue = analysis.bandScore ?? scaledBand;
  const correct = rows.filter((row) => row.status === "CORRECT").length;
  const incorrect = rows.filter((row) => row.status === "INCORRECT").length;
  const skipped = rows.filter((row) => row.status === "SKIPPED").length;
  const timeSpent = formatDuration(
    Math.max(analysis.durationMinutes * 60 - (analysis.timeRemainingSec ?? 0), 0),
  );
  const typeStats = buildStats(
    rows.map((row) => ({ key: row.question.questionType, status: row.status })),
    (key) => questionTypeLabels[key] ?? key,
  );
  const weakTypes = typeStats.filter((stat) => stat.accuracy < 70).sort((a, b) => a.accuracy - b.accuracy);
  const completed = analysis.completedAt
    ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" }).format(
        new Date(analysis.completedAt),
      )
    : null;

  return (
    <StudentShell
      eyebrow={`${skill} result`}
      title={analysis.testTitle}
      description={[completed && `Submitted ${completed}`, `${total} questions`, `${timeSpent} used`]
        .filter(Boolean)
        .join(" · ")}
      action={
        <>
          <Button asChild>
            <Link href={reviewUrl}>
              <Search className="h-4 w-4" aria-hidden="true" />
              Analyse answers
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href={`/tests/${skillPath}/${analysis.testId}`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake test
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href={`/tests/${skillPath}`}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              All {skillPath} tests
            </Link>
          </Button>
        </>
      }
    >
      {banner}
      <section className="pn-learner-hero rounded-[28px] p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
          <div className="flex items-center gap-6">
            <ScoreRing correct={analysis.totalScore} total={total} />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/55">
                Estimated band
              </p>
              <p className="mt-1 bg-gradient-to-r from-surface to-[#c7d2fe] bg-clip-text text-6xl font-bold tracking-tight text-transparent">
                {bandValue?.toFixed(1) ?? "—"}
              </p>
              <p className="mt-1 text-sm text-white/65">
                Raw score {analysis.totalScore}/{total}
              </p>
              {scaledBand !== null ? (
                <p className="mt-2 max-w-60 text-xs leading-5 text-white/55">
                  Indicative: this test has {total} of the 40 exam questions, so
                  the score is scaled to 40.
                </p>
              ) : null}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <ResultFact title="Correct" value={correct} icon={CheckCircle2} tone="success" />
            <ResultFact title="Wrong" value={incorrect} icon={XCircle} tone="destructive" />
            <ResultFact title="Skipped" value={skipped} icon={Circle} tone="muted" />
            <ResultFact title="Time used" value={timeSpent} icon={Clock3} tone="primary" />
          </div>
        </div>
      </section>

      <Card className="rounded-3xl">
        <CardHeader className="flex-row flex-wrap items-end justify-between gap-3">
          <div>
            <CardTitle>Answer sheet</CardTitle>
            <CardDescription>
              Your answer next to the correct one. Open any question to see where the answer is in the{" "}
              {skill === "Listening" ? "recording" : "passage"}.
            </CardDescription>
          </div>
          <Legend />
        </CardHeader>
        <CardContent className="grid gap-6">
          {sections.map(({ section, rows: sectionRows, correct: sectionCorrect }) => (
            <div key={section.id} className="grid gap-2">
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 px-4 py-2.5">
                <p className="min-w-0 truncate text-sm font-bold text-foreground">
                  {sectionLabel} {section.order}
                  <span className="font-medium text-muted-foreground">
                    {" "}
                    · {section.passages[0]?.title ?? section.title}
                  </span>
                </p>
                <p className="shrink-0 rounded-full bg-card px-2.5 py-0.5 text-xs font-bold tabular-nums text-foreground">
                  {sectionCorrect}/{sectionRows.length}
                </p>
              </div>
              <ol className="grid gap-x-6 gap-y-1 md:grid-cols-2">
                {sectionRows.map(({ question, answer, status }) => {
                  const userAnswer = formatUserAnswer(question, answer);
                  return (
                    <li key={question.id}>
                      <Link
                        href={`${reviewUrl}?q=${question.number}`}
                        className="group grid min-h-12 grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-primary-subtle/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <NumberBadge number={question.number} status={status} />
                        <span className="min-w-0">
                          <span
                            className={`block truncate text-sm font-semibold ${
                              status === "INCORRECT"
                                ? "text-destructive line-through decoration-destructive/40"
                                : status === "SKIPPED"
                                  ? "italic text-muted-foreground"
                                  : "text-foreground"
                            }`}
                          >
                            {userAnswer ?? "No answer"}
                          </span>
                          {status !== "CORRECT" ? (
                            <span className="block truncate text-xs text-muted-foreground">
                              Answer: <span className="font-semibold text-success">{formatCorrectAnswer(question)}</span>
                            </span>
                          ) : null}
                        </span>
                        <ArrowRight
                          className="h-4 w-4 text-muted-foreground opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </CardContent>
      </Card>

      <section className="grid gap-4 lg:grid-cols-2">
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle>Accuracy by question type</CardTitle>
            <CardDescription>Which task types cost you the most marks in this test.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
            {typeStats.map((stat) => (
              <div key={stat.key} className="grid gap-1.5">
                <div className="flex justify-between gap-3 text-sm">
                  <span className="font-medium text-foreground">{stat.label}</span>
                  <span className="text-muted-foreground">
                    {stat.correct}/{stat.total} · {stat.accuracy}%
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${stat.accuracy >= 70 ? "bg-success" : stat.accuracy >= 40 ? "bg-warning" : "bg-destructive"}`}
                    style={{ width: `${Math.max(stat.accuracy, 2)}%` }}
                  />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="rounded-3xl pn-learner-hero pn-tone-violet">
          <CardHeader>
            <CardTitle className="text-white">What to do next</CardTitle>
            <CardDescription className="text-white/75">
              {weakTypes.length
                ? `Start with ${weakTypes[0].label.toLowerCase()} — it was your weakest task type.`
                : "No weak task type stood out. Check the questions you skipped, then retake under timed conditions."}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2">
            {incorrect ? (
              <NextStep
                href={`${reviewUrl}?status=INCORRECT`}
                title={`Go through ${incorrect} wrong ${incorrect === 1 ? "answer" : "answers"}`}
                detail={`See the ${skill === "Listening" ? "moment in the recording" : "line in the passage"} that gives each answer.`}
              />
            ) : null}
            {skipped ? (
              <NextStep
                href={`${reviewUrl}?status=SKIPPED`}
                title={`Check ${skipped} skipped ${skipped === 1 ? "question" : "questions"}`}
                detail="In the real test a guess costs nothing, so never leave a blank."
              />
            ) : null}
            <NextStep
              href={`/tests/${skillPath}`}
              title={`Practise another ${skillPath} test`}
              detail="Use a new test to check whether the same task types still cause problems."
            />
          </CardContent>
        </Card>
      </section>
    </StudentShell>
  );
}

function ResultFact({
  title,
  value,
  icon: Icon,
  tone,
}: {
  title: string;
  value: string | number;
  icon: typeof BarChart3;
  tone: "primary" | "success" | "destructive" | "muted";
}) {
  const color = {
    primary: "bg-[#a5b4fc]/20 text-[#c7d2fe]",
    success: "bg-emerald-400/15 text-emerald-300",
    destructive: "bg-rose-400/15 text-rose-300",
    muted: "bg-white/10 text-white/70",
  }[tone];
  return (
    <div className="rounded-2xl border border-white/12 bg-white/[0.07] p-4">
      <span className={`grid h-8 w-8 place-items-center rounded-lg ${color}`}>
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <p className="mt-3 text-2xl font-bold tracking-tight text-white">{value}</p>
      <p className="text-xs font-medium text-white/60">{title}</p>
    </div>
  );
}

function ScoreRing({ correct, total }: { correct: number; total: number }) {
  const ratio = total > 0 ? Math.min(Math.max(correct / total, 0), 1) : 0;
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  return (
    <div
      className="relative hidden h-28 w-28 shrink-0 place-items-center sm:grid"
      aria-label={`${correct} of ${total} correct`}
    >
      <svg viewBox="0 0 104 104" className="absolute inset-0 h-full w-full">
        <defs>
          <linearGradient id="result-ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#a5b4fc" />
            <stop offset="100%" stopColor="#f0abfc" />
          </linearGradient>
        </defs>
        <circle cx="52" cy="52" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="9" />
        <circle
          cx="52"
          cy="52"
          r={radius}
          fill="none"
          stroke="url(#result-ring)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
          transform="rotate(-90 52 52)"
        />
      </svg>
      <span className="relative text-center">
        <span className="block text-2xl font-bold text-white">{Math.round(ratio * 100)}%</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">
          accuracy
        </span>
      </span>
    </div>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-3 text-xs font-medium text-muted-foreground">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-success" /> Correct
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm bg-destructive" /> Wrong
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-sm border border-border bg-card" /> Skipped
      </span>
    </div>
  );
}

function NextStep({ href, title, detail }: { href: string; title: string; detail: string }) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 rounded-2xl bg-white/10 p-4 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      <span>
        <span className="block text-sm font-bold text-white">{title}</span>
        <span className="block text-sm text-white/70">{detail}</span>
      </span>
      <ArrowRight className="h-4 w-4 shrink-0 text-white/70 transition group-hover:translate-x-0.5 group-hover:text-white" aria-hidden="true" />
    </Link>
  );
}

function buildStats(items: { key: string; status: AnswerStatus }[], label: (key: string) => string) {
  const stats = new Map<string, Stat>();
  for (const item of items) {
    const current = stats.get(item.key) ?? { key: item.key, label: label(item.key), correct: 0, total: 0, accuracy: 0 };
    current.total += 1;
    if (item.status === "CORRECT") current.correct += 1;
    current.accuracy = Math.round((current.correct / current.total) * 100);
    stats.set(item.key, current);
  }
  return [...stats.values()];
}
