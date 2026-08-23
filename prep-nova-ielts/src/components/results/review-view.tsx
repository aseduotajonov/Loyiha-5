import Link from "next/link";
import { Bookmark, CheckCircle2, ChevronLeft, ChevronRight, Circle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AiExplanationButton } from "@/components/results/ai-explanation-button";

type ReviewStatus = "SKIPPED" | "CORRECT" | "INCORRECT";

export type ReviewSection = {
  id: string;
  title: string;
  order: number;
  questions: {
    id: string;
    prompt: string;
    questionType: string;
    correctAnswer?: string | null;
    explanation?: string | null;
  }[];
};

export type ReviewAnswer = {
  questionId: string;
  textAnswer?: string | null;
  selectedOptionId?: string | null;
  selectedOption?: { text: string } | null;
  isCorrect?: boolean | null;
  markedForReview?: boolean | null;
};

type ReviewViewProps = {
  skillLabel: "Listening" | "Reading";
  testId: string;
  attemptId: string;
  testTitle: string;
  sections: ReviewSection[];
  answers: ReviewAnswer[];
  questionTypeLabels: Record<string, string>;
  sectionLabel: string;
  filter?: string;
  questionNumber?: string;
};

export function ReviewView({
  skillLabel,
  testId,
  attemptId,
  testTitle,
  sections,
  answers,
  questionTypeLabels,
  sectionLabel,
  filter,
  questionNumber,
}: ReviewViewProps) {
  const skillPath = skillLabel.toLowerCase();
  const answersByQuestion = new Map(answers.map((answer) => [answer.questionId, answer]));
  const allRows = sections.flatMap((section) =>
    section.questions.map((question, sectionQuestionIndex) => {
      const answer = answersByQuestion.get(question.id);
      return {
        section,
        sectionQuestionIndex,
        question,
        answer,
        status: getQuestionStatus(answer),
      };
    }),
  );
  const rows = allRows.filter((row) =>
    filter === "MARKED"
      ? Boolean(row.answer?.markedForReview)
      : filter
        ? row.status === filter
        : true,
  );
  const requestedIndex = Number(questionNumber);
  const currentIndex =
    Number.isFinite(requestedIndex) && requestedIndex > 0
      ? Math.min(Math.max(requestedIndex - 1, 0), Math.max(rows.length - 1, 0))
      : 0;
  const row = rows[currentIndex];
  const baseUrl = `/tests/${skillPath}/${testId}/review`;

  return (
    <div className="relative min-h-screen">
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="learner-page-header flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">{skillLabel} review</p>
            <h1 className="mt-1 text-3xl font-semibold text-foreground">{testTitle}</h1>
            <p className="mt-2 text-muted-foreground">
              Review submitted answers, answer keys, explanations, and marked questions.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href={`/tests/${skillPath}/${testId}/result`}>Back to result</Link>
          </Button>
        </div>

        <div className="segmented-track flex w-fit max-w-full gap-1 overflow-x-auto rounded-xl p-1">
          {[
            ["All", ""],
            ["Correct", "CORRECT"],
            ["Incorrect", "INCORRECT"],
            ["Skipped", "SKIPPED"],
            ["Marked", "MARKED"],
          ].map(([label, value]) => (
            <Link
              key={label}
              href={value ? `${baseUrl}?status=${value}` : baseUrl}
              aria-current={(filter ?? "") === value ? "page" : undefined}
              className={`flex min-h-11 shrink-0 items-center rounded-lg px-4 text-sm font-bold ${
                (filter ?? "") === value
                  ? "bg-white/90 text-primary shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>

        {row ? (
          <>
            <div className="grid gap-4 lg:grid-cols-[1fr_260px]">
              <QuestionCard
                row={row}
                globalQuestionNumber={
                  allRows.findIndex((item) => item.question.id === row.question.id) + 1
                }
                questionTypeLabels={questionTypeLabels}
                sectionLabel={sectionLabel}
                attemptId={attemptId}
              />
              <aside className="glass-card h-fit rounded-[18px] border p-4 lg:sticky lg:top-6">
                <p className="font-semibold text-foreground">Question navigation</p>
                <p className="text-sm text-muted-foreground">
                  Showing {currentIndex + 1} of {rows.length}
                </p>
                <div className="mt-4 grid grid-cols-5 gap-2">
                  {rows.map((item, index) => {
                    const globalNumber =
                      allRows.findIndex((rowItem) => rowItem.question.id === item.question.id) + 1;
                    return (
                      <Link
                        key={item.question.id}
                        href={withQuery(baseUrl, filter, index + 1)}
                        className={[
                          "grid h-9 place-items-center rounded-md border text-sm font-medium",
                          index === currentIndex
                            ? "border-primary bg-primary text-primary-foreground"
                            : item.status === "CORRECT"
                              ? "border-primary/30 bg-secondary text-secondary-foreground"
                              : item.status === "INCORRECT"
                                ? "border-destructive/30 bg-destructive/5 text-destructive"
                                : "border-border text-muted-foreground hover:bg-muted",
                        ].join(" ")}
                      >
                        {globalNumber}
                      </Link>
                    );
                  })}
                </div>
              </aside>
            </div>

            <div className="flex flex-wrap justify-between gap-2">
              <Button asChild variant="outline" aria-disabled={currentIndex === 0}>
                <Link href={withQuery(baseUrl, filter, Math.max(currentIndex, 1))}>
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  Previous
                </Link>
              </Button>
              <Button asChild variant="outline" aria-disabled={currentIndex === rows.length - 1}>
                <Link href={withQuery(baseUrl, filter, Math.min(currentIndex + 2, rows.length))}>
                  Next
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </>
        ) : (
          <Card className="state-panel">
            <CardContent className="p-6 text-sm text-muted-foreground">
              No questions match this filter.
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}

function QuestionCard({
  row,
  globalQuestionNumber,
  questionTypeLabels,
  sectionLabel,
  attemptId,
}: {
  row: {
    section: { title: string; order: number };
    sectionQuestionIndex: number;
    question: {
      id: string;
      prompt: string;
      questionType: string;
      correctAnswer?: string | null;
      explanation?: string | null;
    };
    answer?: ReviewAnswer;
    status: ReviewStatus;
  };
  globalQuestionNumber: number;
  questionTypeLabels: Record<string, string>;
  sectionLabel: string;
  attemptId: string;
}) {
  const selected = row.answer?.selectedOption?.text;
  const userAnswer = selected ?? row.answer?.textAnswer ?? "Skipped";
  const fallbackExplanation = row.question.explanation ?? "No stored explanation is available yet.";
  const icon =
    row.status === "CORRECT" ? (
      <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
    ) : row.status === "INCORRECT" ? (
      <XCircle className="h-5 w-5 text-destructive" aria-hidden="true" />
    ) : (
      <Circle className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
    );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-sm font-medium text-primary">
              {sectionLabel} {row.section.order} - Question {globalQuestionNumber}
            </p>
            <CardTitle className="mt-1 text-xl leading-7">{row.question.prompt}</CardTitle>
          </div>
          <div className="inset-surface flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium">
            {icon}
            {row.status}
          </div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-3 md:grid-cols-4">
          <Info title="Question number" value={String(globalQuestionNumber)} />
          <Info
            title="Question type"
            value={questionTypeLabels[row.question.questionType] ?? row.question.questionType}
          />
          <Info title="Your answer" value={userAnswer} />
          <Info title="Correct answer" value={row.question.correctAnswer ?? "Not set"} />
        </div>
        <Info
          title="Marked for review"
          value={row.answer?.markedForReview ? "Marked" : "Not marked"}
        />
        {row.answer?.markedForReview ? (
          <p className="inline-flex w-fit items-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm text-secondary-foreground">
            <Bookmark className="h-4 w-4" aria-hidden="true" />
            Marked for review during the test
          </p>
        ) : null}
        {row.status === "INCORRECT" ? (
          <AiExplanationButton
            attemptId={attemptId}
            questionId={row.question.id}
            fallbackExplanation={fallbackExplanation}
          />
        ) : row.question.explanation ? (
          <div className="inset-surface rounded-xl p-4 text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Explanation: </span>
            {row.question.explanation}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function Info({ title, value }: { title: string; value: string }) {
  return (
    <div className="inset-surface rounded-xl p-3">
      <p className="text-xs font-medium uppercase tracking-normal text-muted-foreground">{title}</p>
      <p className="mt-1 text-sm font-medium text-foreground">{value}</p>
    </div>
  );
}

function getQuestionStatus(answer: ReviewAnswer | undefined): ReviewStatus {
  if (!answer?.textAnswer && !answer?.selectedOptionId) return "SKIPPED";
  return answer.isCorrect ? "CORRECT" : "INCORRECT";
}

function withQuery(baseUrl: string, filter: string | undefined, question: number) {
  const params = new URLSearchParams();
  if (filter) params.set("status", filter);
  params.set("q", String(question));
  return `${baseUrl}?${params.toString()}`;
}
