"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Pause,
  Play,
  RotateCcw,
  XCircle,
} from "lucide-react";
import { AiExplanationButton } from "@/components/results/ai-explanation-button";
import { NumberBadge } from "@/components/results/number-badge";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import {
  formatClock,
  isUsefulExplanation,
  locateEvidence,
  parseAudioTimestamp,
  stripAudioTimestamp,
  type EvidenceRange,
  type LocatedEvidence,
} from "@/lib/answer-evidence";
import {
  answerStatus,
  correctAnswerForms,
  formatCorrectAnswer,
  formatUserAnswer,
  type AnalysisAnswer,
  type AnalysisQuestion,
  type AnalysisSection,
  type AnalysisSkill,
  type AnswerStatus,
  type AttemptAnalysis,
} from "@/lib/attempt-analysis";

type Filter = "" | AnswerStatus | "MARKED";

const filters: { label: string; value: Filter }[] = [
  { label: "All", value: "" },
  { label: "Wrong", value: "INCORRECT" },
  { label: "Skipped", value: "SKIPPED" },
  { label: "Correct", value: "CORRECT" },
  { label: "Marked", value: "MARKED" },
];

type ReviewViewProps = {
  skill: AnalysisSkill;
  analysis: AttemptAnalysis;
  questionTypeLabels: Record<string, string>;
  sectionLabel: string;
  initialFilter?: string;
  initialQuestion?: string;
};

type Row = {
  section: AnalysisSection;
  question: AnalysisQuestion;
  answer: AnalysisAnswer | undefined;
  status: AnswerStatus;
};

export function ReviewView({
  skill,
  analysis,
  questionTypeLabels,
  sectionLabel,
  initialFilter,
  initialQuestion,
}: ReviewViewProps) {
  const skillPath = skill.toLowerCase();
  const resultUrl = `/tests/${skillPath}/${analysis.testId}/result/${analysis.attemptId}`;
  const allRows = useMemo<Row[]>(() => {
    const answers = new Map(analysis.answers.map((answer) => [answer.questionId, answer]));
    return analysis.sections.flatMap((section) =>
      section.questions.map((question) => {
        const answer = answers.get(question.id);
        return { section, question, answer, status: answerStatus(answer) };
      }),
    );
  }, [analysis]);

  const [filter, setFilter] = useState<Filter>(() =>
    filters.some((item) => item.value === initialFilter) ? (initialFilter as Filter) : "",
  );
  const rows = useMemo(() => allRows.filter((row) => matchesFilter(row, filter)), [allRows, filter]);
  const [currentId, setCurrentId] = useState<string | undefined>(() => {
    const requested = allRows.find((row) => row.question.number === Number(initialQuestion));
    const pool = allRows.filter((row) => matchesFilter(row, filter));
    return (requested && pool.includes(requested) ? requested : pool[0])?.question.id;
  });
  const current = rows.find((row) => row.question.id === currentId) ?? rows[0];
  const position = current ? rows.indexOf(current) : -1;

  // The URL follows the learner's own navigation so a question can be shared or
  // reloaded. It is only written from event handlers: writing history during
  // the first render races the router and can re-request the server page.
  const select = useCallback(
    (id: string | undefined, nextFilter: Filter) => {
      setFilter(nextFilter);
      setCurrentId(id);
      const number = allRows.find((row) => row.question.id === id)?.question.number;
      const params = new URLSearchParams();
      if (nextFilter) params.set("status", nextFilter);
      if (number) params.set("q", String(number));
      const query = params.toString();
      window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    },
    [allRows],
  );

  const goTo = useCallback(
    (offset: number) => {
      const next = rows[position + offset];
      if (next) select(next.question.id, filter);
    },
    [rows, position, select, filter],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable='true'], audio")) return;
      if (event.key === "ArrowRight") goTo(1);
      if (event.key === "ArrowLeft") goTo(-1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goTo]);

  const seekRef = useRef<((seconds: number) => void) | null>(null);
  const counts = useMemo(
    () =>
      Object.fromEntries(
        filters.map((item) => [item.value, allRows.filter((row) => matchesFilter(row, item.value)).length]),
      ) as Record<Filter, number>,
    [allRows],
  );

  return (
    <StudentShell
      eyebrow={`${skill} · Answer analysis`}
      title={analysis.testTitle}
      description={`See why each answer is right or wrong, and where it comes from in the ${
        skill === "Listening" ? "recording" : "passage"
      }. Use ← and → to move between questions.`}
      action={
        <>
          <Button asChild variant="outline">
            <Link href={resultUrl}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to result
            </Link>
          </Button>
          <Button asChild variant="ghost">
            <Link href={`/tests/${skillPath}/${analysis.testId}`}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Retake test
            </Link>
          </Button>
        </>
      }
    >
      <section className="glass-card grid gap-4 rounded-3xl border p-4 sm:p-5">
        <div className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-2xl border border-border bg-card p-1.5" role="tablist">
          {filters.map((item) => {
            const active = filter === item.value;
            return (
              <button
                key={item.label}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={!counts[item.value]}
                onClick={() => {
                  const first = allRows.find((row) => matchesFilter(row, item.value));
                  select(first?.question.id, item.value);
                }}
                className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl px-3.5 text-sm font-bold transition disabled:opacity-40 ${
                  active
                    ? "bg-gradient-to-r from-primary to-[#6366f1] text-white shadow-[0_8px_20px_rgba(49,87,225,0.28)]"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {item.label}
                <span
                  className={`rounded-md px-1.5 text-xs tabular-nums ${active ? "bg-white/20" : "bg-muted"}`}
                >
                  {counts[item.value]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3">
          {analysis.sections.map((section) => (
            <div key={section.id} className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 min-w-16 shrink-0 whitespace-nowrap text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground">
                {sectionLabel} {section.order}
              </span>
              {allRows
                .filter((row) => row.section.id === section.id)
                .map((row) => {
                  const inFilter = matchesFilter(row, filter);
                  return (
                    <button
                      key={row.question.id}
                      type="button"
                      onClick={() => select(row.question.id, inFilter ? filter : "")}
                      aria-label={`Question ${row.question.number}, ${statusLabel(row.status)}`}
                      aria-current={row.question.id === current?.question.id ? "true" : undefined}
                      className={`rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${inFilter ? "" : "opacity-35"}`}
                    >
                      <NumberBadge
                        number={row.question.number}
                        status={row.status}
                        active={row.question.id === current?.question.id}
                      />
                    </button>
                  );
                })}
            </div>
          ))}
        </div>
      </section>

      {current ? (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
          <div className="grid gap-4">
            <QuestionPanel
              key={current.question.id}
              row={current}
              skill={skill}
              sectionLabel={sectionLabel}
              attemptId={analysis.attemptId}
              typeLabel={questionTypeLabels[current.question.questionType] ?? current.question.questionType}
              onSeek={(seconds) => seekRef.current?.(seconds)}
            />
            <div className="flex items-center justify-between gap-2">
              <Button variant="outline" disabled={position <= 0} onClick={() => goTo(-1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <p className="text-sm font-medium text-muted-foreground">
                {position + 1} of {rows.length}
              </p>
              <Button variant="outline" disabled={position >= rows.length - 1} onClick={() => goTo(1)}>
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <EvidencePanel row={current} skill={skill} sectionLabel={sectionLabel} seekRef={seekRef} />
        </div>
      ) : (
        <div className="state-panel rounded-3xl border p-6 text-sm text-muted-foreground">
          No questions match this filter.
        </div>
      )}
    </StudentShell>
  );
}

function QuestionPanel({
  row,
  skill,
  sectionLabel,
  attemptId,
  typeLabel,
  onSeek,
}: {
  row: Row;
  skill: AnalysisSkill;
  sectionLabel: string;
  attemptId: string;
  typeLabel: string;
  onSeek: (seconds: number) => void;
}) {
  const { question, answer, status } = row;
  const userAnswer = formatUserAnswer(question, answer);
  const useful = isUsefulExplanation(question.explanation);
  const timestamp = skill === "Listening" ? parseAudioTimestamp(question.explanation) : null;
  const explanation = useful && question.explanation ? stripAudioTimestamp(question.explanation) : null;

  return (
    <article className="glass-card grid gap-5 rounded-3xl border p-5 sm:p-6">
      <header className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-primary">
            {sectionLabel} {row.section.order} · Question {question.number}
          </p>
          <StatusPill status={status} />
        </div>
        <h2 className="text-lg font-semibold leading-7 text-foreground">{question.prompt}</h2>
        <div className="flex flex-wrap gap-2">
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-semibold text-muted-foreground">
            {typeLabel}
          </span>
          {answer?.markedForReview ? (
            <span className="inline-flex items-center gap-1 rounded-md bg-warning-subtle px-2 py-1 text-xs font-semibold text-warning">
              <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
              You flagged this question
            </span>
          ) : null}
        </div>
      </header>

      {question.options.length ? (
        <ul className="grid gap-2">
          {question.options.map((option) => {
            const chosen = answer?.selectedOptionId === option.id ||
              (!answer?.selectedOptionId && answer?.textAnswer?.trim().toUpperCase() === option.label);
            const correct = option.isCorrect || question.correctAnswer?.trim().toUpperCase() === option.label;
            return (
              <li
                key={option.id}
                className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${
                  correct
                    ? "border-success/40 bg-success-subtle"
                    : chosen
                      ? "border-destructive/40 bg-destructive/5"
                      : "border-border/70 bg-muted/40"
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${
                    correct ? "bg-success text-white" : chosen ? "bg-destructive text-white" : "bg-muted text-muted-foreground"
                  }`}
                >
                  {option.label}
                </span>
                <span className="min-w-0 flex-1 pt-0.5 text-foreground">{option.text}</span>
                <span className="flex shrink-0 gap-1 pt-0.5 text-xs font-bold">
                  {chosen ? (
                    <span className={correct ? "text-success" : "text-destructive"}>Your answer</span>
                  ) : null}
                  {correct && !chosen ? <span className="text-success">Correct</span> : null}
                </span>
              </li>
            );
          })}
          {!userAnswer ? <li className="text-sm italic text-muted-foreground">You did not choose an option.</li> : null}
        </ul>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <AnswerBox
            title="Your answer"
            value={userAnswer ?? "No answer"}
            tone={status === "CORRECT" ? "success" : status === "INCORRECT" ? "destructive" : "muted"}
          />
          <AnswerBox title="Correct answer" value={formatCorrectAnswer(question)} tone="success" />
        </div>
      )}

      <section className="grid gap-3 border-t border-border/70 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-foreground">Why this is the answer</h3>
          {timestamp !== null ? (
            <Button size="sm" variant="secondary" onClick={() => onSeek(timestamp)}>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              Play from {formatClock(timestamp)}
            </Button>
          ) : null}
        </div>
        {explanation ? (
          <p className="text-sm leading-6 text-foreground/90">{explanation}</p>
        ) : (
          <p className="text-sm leading-6 text-muted-foreground">
            There is no written explanation for this question yet. The highlighted{" "}
            {skill === "Listening" ? "part of the transcript" : "sentence in the passage"} shows where the
            answer most likely comes from.
          </p>
        )}
        {status !== "CORRECT" ? (
          <AiExplanationButton
            attemptId={attemptId}
            questionId={question.id}
            fallbackExplanation={explanation ?? "No stored explanation is available yet."}
          />
        ) : null}
      </section>
    </article>
  );
}

function EvidencePanel({
  row,
  skill,
  sectionLabel,
  seekRef,
}: {
  row: Row;
  skill: AnalysisSkill;
  sectionLabel: string;
  seekRef: React.RefObject<((seconds: number) => void) | null>;
}) {
  const passage =
    row.section.passages.find((item) => item.id === row.question.passageId) ?? row.section.passages[0];
  const text = skill === "Listening" ? (row.section.audio?.transcript ?? "") : (passage?.content ?? "");
  const evidence = useMemo(
    () =>
      locateEvidence({
        text,
        explanation: row.question.explanation,
        prompt: row.question.prompt,
        correctAnswers: correctAnswerForms(row.question),
      }),
    [text, row.question],
  );

  return (
    <aside className="glass-card grid gap-4 rounded-3xl border p-5 sm:p-6 lg:sticky lg:top-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
          {skill === "Listening" ? "Recording" : "Passage"} · {sectionLabel} {row.section.order}
        </p>
        <EvidenceNote source={evidence.source} />
      </div>
      {skill === "Reading" && passage ? (
        <h3 className="-mt-2 text-lg font-bold text-foreground">{passage.title}</h3>
      ) : null}
      {skill === "Listening" && row.section.audio ? (
        <AudioPlayer key={row.section.audio.url} src={row.section.audio.url} seekRef={seekRef} />
      ) : null}
      {text ? (
        <HighlightedText
          text={text}
          evidence={evidence}
          scrollKey={row.question.id}
          className={skill === "Listening" ? "max-h-[26rem]" : "max-h-[calc(100svh-12rem)] min-h-[18rem]"}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          {skill === "Listening"
            ? "A transcript is not available for this recording."
            : "The passage text is not available for this question."}
        </p>
      )}
    </aside>
  );
}

function EvidenceNote({ source }: { source: LocatedEvidence["source"] }) {
  if (!source) return null;
  const copy = {
    quote: "Highlighted: the exact words the answer comes from",
    paragraph: "Highlighted: the paragraph named in the explanation",
    match: "Highlighted: likely location, matched automatically",
  }[source];
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span className="h-2.5 w-2.5 rounded-sm bg-yellow-300" aria-hidden="true" />
      {copy}
    </span>
  );
}

function HighlightedText({
  text,
  evidence,
  scrollKey,
  className,
}: {
  text: string;
  evidence: LocatedEvidence;
  scrollKey: string;
  className: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    const target = container?.querySelector<HTMLElement>("[data-evidence]");
    if (!container) return;
    if (!target) {
      container.scrollTo({ top: 0 });
      return;
    }
    const offset =
      target.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo({ top: Math.max(offset - container.clientHeight / 3, 0) });
  }, [scrollKey]);

  return (
    <div
      ref={containerRef}
      className={`relative overflow-y-auto rounded-xl border border-border/70 bg-muted/40 p-4 text-[0.95rem] leading-[1.85] whitespace-pre-line text-foreground ${className}`}
    >
      {renderRanges(text, evidence.ranges)}
    </div>
  );
}

function renderRanges(text: string, ranges: EvidenceRange[]) {
  if (!ranges.length) return text;
  const cuts = new Set([0, text.length]);
  for (const range of ranges) {
    cuts.add(range.start);
    cuts.add(range.end);
  }
  const points = [...cuts].sort((a, b) => a - b);
  const nodes: React.ReactNode[] = [];
  let marked = false;
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index];
    const end = points[index + 1];
    const covering = ranges.filter((range) => range.start <= start && range.end >= end);
    const slice = text.slice(start, end);
    if (!covering.length) {
      nodes.push(slice);
      continue;
    }
    const strong = covering.some((range) => range.kind !== "paragraph");
    const first = !marked && (strong || !ranges.some((range) => range.kind !== "paragraph"));
    if (first) marked = true;
    nodes.push(
      <mark
        key={start}
        data-evidence={first ? "" : undefined}
        className={
          strong
            ? "rounded-[3px] bg-yellow-200 px-0.5 text-foreground [box-decoration-break:clone]"
            : "bg-warning-subtle/70 text-foreground"
        }
      >
        {slice}
      </mark>,
    );
  }
  return nodes;
}

function AudioPlayer({
  src,
  seekRef,
}: {
  src: string;
  seekRef: React.RefObject<((seconds: number) => void) | null>;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    seekRef.current = (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = Math.max(seconds - 2, 0);
      void audio.play().catch(() => setFailed(true));
    };
    return () => {
      seekRef.current = null;
    };
  }, [seekRef]);

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => setFailed(true));
    else audio.pause();
  }

  return (
    <div className="grid gap-2 rounded-2xl border border-border/70 bg-muted/40 p-3">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
        onError={() => setFailed(true)}
      />
      <div className="flex items-center gap-3">
        <Button
          type="button"
          size="icon"
          className="h-10 min-h-10 w-10 shrink-0 rounded-full"
          aria-label={playing ? "Pause recording" : "Play recording"}
          disabled={failed}
          onClick={toggle}
        >
          {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
        </Button>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={Math.min(time, duration || 0)}
          disabled={failed || !duration}
          aria-label="Seek recording"
          onChange={(event) => {
            const audio = audioRef.current;
            if (audio) audio.currentTime = Number(event.target.value);
          }}
          className="h-1.5 min-w-0 flex-1 cursor-pointer accent-primary"
        />
        <span className="shrink-0 text-xs font-semibold tabular-nums text-muted-foreground">
          {formatClock(time)} / {duration ? formatClock(duration) : "--:--"}
        </span>
      </div>
      {failed ? (
        <p className="text-xs text-destructive">The recording could not be played in this browser.</p>
      ) : null}
    </div>
  );
}

function AnswerBox({
  title,
  value,
  tone,
}: {
  title: string;
  value: string;
  tone: "success" | "destructive" | "muted";
}) {
  const styles = {
    success: "border-success/40 bg-success-subtle text-success",
    destructive: "border-destructive/40 bg-destructive/5 text-destructive",
    muted: "border-border bg-muted/50 text-muted-foreground italic",
  }[tone];
  return (
    <div className={`rounded-xl border p-3 ${styles}`}>
      <p className="text-xs font-bold uppercase tracking-[0.06em] text-muted-foreground not-italic">{title}</p>
      <p className="mt-1 break-words text-base font-semibold">{value}</p>
    </div>
  );
}

function StatusPill({ status }: { status: AnswerStatus }) {
  const config = {
    CORRECT: { icon: CheckCircle2, className: "bg-success-subtle text-success" },
    INCORRECT: { icon: XCircle, className: "bg-destructive/10 text-destructive" },
    SKIPPED: { icon: Circle, className: "bg-muted text-muted-foreground" },
  }[status];
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${config.className}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {statusLabel(status)}
    </span>
  );
}

function statusLabel(status: AnswerStatus) {
  return { CORRECT: "Correct", INCORRECT: "Wrong", SKIPPED: "Skipped" }[status];
}

function matchesFilter(row: Row, filter: Filter) {
  if (!filter) return true;
  if (filter === "MARKED") return Boolean(row.answer?.markedForReview);
  return row.status === filter;
}
