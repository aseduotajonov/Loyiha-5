"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AttemptSaveStatus } from "@/components/tests/attempt-save-status";
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";
import { SubmissionReviewDialog } from "@/components/tests/submission-review-dialog";
import {
  readingQuestionTypeInstructions,
  readingQuestionTypeLabels,
} from "@/constants/reading";
import {
  AttemptRequestTimeoutError,
  fetchAttemptRequest,
} from "@/hooks/attempt-request";
import { useAttemptAutosave } from "@/hooks/use-attempt-autosave";
import { useAttemptCountdown } from "@/hooks/use-attempt-countdown";
import {
  GroupRenderer,
  type PublicQuestion,
} from "@/components/ielts/group-renderer";
import type { Group } from "@/lib/ielts/model";
import { isUnsupportedRichMediaQuestionType } from "@/lib/question-capabilities";

type ReadingRunnerProps = {
  preview?: boolean;
  mode: "practice";
  test: {
    id: string;
    title: string;
    durationMinutes: number;
    passages: {
      id: string;
      title: string;
      content: string;
      formatting?: {
        start: number;
        end: number;
        bold: boolean;
        italic: boolean;
      }[];
      instructions: string;
      order: number;
      groups?: Group[];
      questions: {
        authored?: Partial<PublicQuestion>;
        id: string;
        prompt: string;
        questionType: string;
        order: number;
        options: {
          id: string;
          text: string;
          order: number;
        }[];
      }[];
    }[];
  };
  initialAttemptId: string | null;
  initialCurrentQuestionIndex: number;
  initialTimeRemainingSec: number | null;
  initialAnswers: Record<
    string,
    { value: string; selectedOptionId: string | null; markedForReview: boolean }
  >;
};

type SubmitResult = {
  rawScore: number;
  totalQuestions: number;
  bandScore: number | null;
  summary: string | null;
  resultUrl?: string;
};

type PassageHighlight = {
  id: string;
  start: number;
  end: number;
  text: string;
};

type ReadingPane = "passage" | "questions";

type ReadingScrollPositions = Record<
  number,
  {
    passage: number;
    questions: number;
  }
>;

export function ReadingTestRunner({
  preview = false,
  test,
  initialAttemptId,
  initialCurrentQuestionIndex,
  initialTimeRemainingSec,
  initialAnswers,
}: ReadingRunnerProps) {
  const router = useRouter();
  const saveTimer = useRef<number | null>(null);
  const passageRef = useRef<HTMLElement | null>(null);
  const passageScrollRef = useRef<HTMLDivElement | null>(null);
  const questionsScrollRef = useRef<HTMLDivElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const submitInFlightRef = useRef(false);
  const annotationsLoaded = useRef(false);
  const panePreferenceLoaded = useRef(false);
  const scrollPositionsLoaded = useRef(false);
  const scrollPositionsRef = useRef<ReadingScrollPositions>({});
  const [answers, setAnswers] = useState(initialAnswers);
  const [currentIndex, setCurrentIndex] = useState(initialCurrentQuestionIndex);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const secondsRemaining = useAttemptCountdown(
    initialTimeRemainingSec ?? test.durationMinutes * 60,
    !preview && !result,
  );
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [highlights, setHighlights] = useState<
    Record<number, PassageHighlight[]>
  >({});
  const [activePane, setActivePane] = useState<ReadingPane>("passage");
  const [passagePanePercent, setPassagePanePercent] = useState(52);
  const [passageTextSize, setPassageTextSize] = useState(16);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitDestination, setExitDestination] = useState("/tests/reading");
  const [exitSaving, setExitSaving] = useState(false);
  const [exitSaveFailed, setExitSaveFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function resizeReadingPanes(clientX: number) {
    const bounds = workspaceRef.current?.getBoundingClientRect();
    if (!bounds || bounds.width <= 0) return;
    const nextPercent = ((clientX - bounds.left) / bounds.width) * 100;
    setPassagePanePercent(Math.min(64, Math.max(38, nextPercent)));
  }

  const questions = useMemo(
    () =>
      test.passages.flatMap((passage) =>
        passage.questions.map((question) => ({
          ...question,
          passageId: passage.id,
          passageOrder: passage.order,
          passageTitle: passage.title,
          instructions: passage.instructions,
          content: passage.content,
        })),
      ),
    [test.passages],
  );

  const safeCurrentIndex = Math.min(
    Math.max(currentIndex, 0),
    Math.max(questions.length - 1, 0),
  );
  const currentQuestion = questions[safeCurrentIndex];
  const currentAnswer = currentQuestion
    ? (answers[currentQuestion.id] ?? {
        value: "",
        selectedOptionId: null,
        markedForReview: false,
      })
    : { value: "", selectedOptionId: null, markedForReview: false };
  const currentPassage = test.passages.find(
    (passage) => passage.order === currentQuestion?.passageOrder,
  );
  const currentPassageQuestions = questions.filter(
    (question) => question.passageOrder === currentQuestion?.passageOrder,
  );
  const answeredCount = questions.filter((question) =>
    isAnswered(answers[question.id]),
  ).length;
  const markedCount = questions.filter(
    (question) => answers[question.id]?.markedForReview,
  ).length;
  const serializedAnswers = useMemo(
    () =>
      Object.fromEntries(
        questions.map((question) => [
          question.id,
          {
            value: answers[question.id]?.value ?? "",
            selectedOptionId: answers[question.id]?.selectedOptionId ?? null,
            markedForReview: Boolean(answers[question.id]?.markedForReview),
          },
        ]),
      ),
    [answers, questions],
  );
  const autosave = useAttemptAutosave({
    endpoint: "/api/reading/attempts",
    initialAttemptId,
    enabled: !preview && Boolean(questions.length) && !result,
    payload: {
      testId: test.id,
      currentQuestionIndex: safeCurrentIndex,
      timeRemainingSec: secondsRemaining,
      answers: serializedAnswers,
    },
  });
  const attemptStorageIdentity =
    autosave.attemptId ?? initialAttemptId ?? "draft";
  const annotationKey = annotationStorageKey(test.id, attemptStorageIdentity);

  useEffect(() => {
    annotationsLoaded.current = false;
    try {
      const stored =
        window.sessionStorage.getItem(annotationKey) ??
        window.sessionStorage.getItem(legacyAnnotationStorageKey(test.id));
      if (!stored) {
        annotationsLoaded.current = true;
        return;
      }
      const parsed = parseStoredAnnotations(stored, test.passages);
      if (!parsed) throw new Error("Invalid reading annotations");
      const timeout = window.setTimeout(() => {
        setNotes(parsed.notes);
        setHighlights(parsed.highlights);
        annotationsLoaded.current = true;
      }, 0);
      return () => window.clearTimeout(timeout);
    } catch {
      try {
        window.sessionStorage.removeItem(annotationKey);
        window.sessionStorage.removeItem(legacyAnnotationStorageKey(test.id));
      } catch {
        // In-memory annotations remain usable when browser storage is unavailable.
      }
      annotationsLoaded.current = true;
    }
  }, [annotationKey, test.id, test.passages]);

  useEffect(() => {
    if (!annotationsLoaded.current) return;
    try {
      window.sessionStorage.setItem(
        annotationKey,
        JSON.stringify({ notes, highlights }),
      );
      if (attemptStorageIdentity !== "draft") {
        window.sessionStorage.removeItem(
          annotationStorageKey(test.id, "draft"),
        );
        window.sessionStorage.removeItem(legacyAnnotationStorageKey(test.id));
      }
    } catch {
      // In-memory annotations remain usable when browser storage is unavailable or full.
    }
  }, [annotationKey, attemptStorageIdentity, highlights, notes, test.id]);

  useEffect(() => {
    let storedPane: string | null = null;
    try {
      storedPane = window.sessionStorage.getItem(
        readingPaneStorageKey(test.id, attemptStorageIdentity),
      );
    } catch {
      panePreferenceLoaded.current = true;
      return;
    }
    const restoreTimer = window.setTimeout(() => {
      if (storedPane === "passage" || storedPane === "questions") {
        setActivePane(storedPane);
      }
      panePreferenceLoaded.current = true;
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, [attemptStorageIdentity, test.id]);

  useEffect(() => {
    if (!panePreferenceLoaded.current) return;
    try {
      window.sessionStorage.setItem(
        readingPaneStorageKey(test.id, attemptStorageIdentity),
        activePane,
      );
    } catch {
      // The in-memory preference still works when browser storage is unavailable.
    }
  }, [activePane, attemptStorageIdentity, test.id]);

  useEffect(() => {
    if (!currentPassage) return;

    if (!scrollPositionsLoaded.current) {
      try {
        const storedPositions = window.sessionStorage.getItem(
          readingScrollStorageKey(test.id, attemptStorageIdentity),
        );
        if (storedPositions) {
          const parsedPositions: unknown = JSON.parse(storedPositions);
          if (!isReadingScrollPositions(parsedPositions)) {
            throw new Error("Invalid reading scroll positions");
          }
          scrollPositionsRef.current = parsedPositions;
        }
      } catch {
        try {
          window.sessionStorage.removeItem(
            readingScrollStorageKey(test.id, attemptStorageIdentity),
          );
        } catch {
          // Scroll positions remain available in memory for this page session.
        }
      }
      scrollPositionsLoaded.current = true;
    }

    const position = scrollPositionsRef.current[currentPassage.order];
    const restoreTimer = window.setTimeout(() => {
      if (passageScrollRef.current) {
        passageScrollRef.current.scrollTop = position?.passage ?? 0;
      }
      if (questionsScrollRef.current) {
        questionsScrollRef.current.scrollTop = position?.questions ?? 0;
      }
    }, 0);

    return () => window.clearTimeout(restoreTimer);
  }, [attemptStorageIdentity, currentPassage, test.id]);

  useEffect(() => {
    if (!questions.length || result) return;
    autosave.markChangesQueued();
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void autosave.save();
    }, 700);

    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    answers,
    autosave.markChangesQueued,
    autosave.save,
    currentIndex,
    questions.length,
    result,
  ]);

  useEffect(() => {
    if (!questions.length || result || secondsRemaining <= 0) return;
    if (secondsRemaining % 15 === 0) {
      void autosave.save({ force: true });
    }
    // Autosave intentionally reads the latest payload through the recovery hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave.save, questions.length, secondsRemaining, result]);

  useEffect(() => {
    if (result || !questions.length) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [questions.length, result]);

  useEffect(() => {
    if (result || !questions.length) return;

    function saveWhenHidden() {
      if (document.hidden) void autosave.save({ force: true });
    }

    document.addEventListener("visibilitychange", saveWhenHidden);
    return () =>
      document.removeEventListener("visibilitychange", saveWhenHidden);
    // The autosave object is recreated, while its save callback is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave.save, questions.length, result]);

  function setAnswer(
    questionId: string,
    value: string,
    selectedOptionId: string | null = null,
  ) {
    setAnswers((current) => ({
      ...current,
      [questionId]: {
        value,
        selectedOptionId,
        markedForReview: Boolean(current[questionId]?.markedForReview),
      },
    }));
  }

  function toggleReview(questionId: string) {
    setAnswers((current) => ({
      ...current,
      [questionId]: {
        value: current[questionId]?.value ?? "",
        selectedOptionId: current[questionId]?.selectedOptionId ?? null,
        markedForReview: !current[questionId]?.markedForReview,
      },
    }));
  }

  function submit(options: { force?: boolean } = {}) {
    if (preview) {
      setError("Preview only: answers are not submitted.");
      return;
    }
    if (result || isPending || submitInFlightRef.current) return;
    if (!options.force) {
      setReviewOpen(true);
      return;
    }

    submitInFlightRef.current = true;
    startTransition(async () => {
      setError(null);
      try {
        await autosave.save({ force: true });
        const response = await fetchAttemptRequest(
          "/api/reading/attempts/submit",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              testId: test.id,
              attemptId: autosave.getAttemptId(),
              currentQuestionIndex: safeCurrentIndex,
              timeRemainingSec: secondsRemaining,
              answers: serializedAnswers,
            }),
          },
        );
        const body = (await response.json().catch(() => null)) as {
          result?: SubmitResult;
          error?: string;
        } | null;

        if (!response.ok || !body?.result) {
          setReviewOpen(false);
          setError(body?.error ?? "Unable to submit reading test.");
          return;
        }

        setReviewOpen(false);
        setResult(body.result);
        router.push(
          body.result.resultUrl ?? `/tests/reading/${test.id}/result`,
        );
      } catch (submitError) {
        setReviewOpen(false);
        setError(
          submitError instanceof AttemptRequestTimeoutError
            ? "Submission took too long. Your answers are saved; check the connection and retry."
            : navigator.onLine
              ? "A network error interrupted submission. Your answers remain queued for saving."
              : "You are offline. Reconnect before submitting this test.",
        );
      } finally {
        submitInFlightRef.current = false;
      }
    });
  }

  useEffect(() => {
    if (secondsRemaining !== 0 || result) return;
    const submitTimer = window.setTimeout(() => {
      setReviewOpen(true);
      submit({ force: true });
    }, 0);
    return () => window.clearTimeout(submitTimer);
    // submit intentionally uses latest component state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, result]);

  function requestExit(destination: string) {
    if (preview) {
      setError("Use Return to Review above the preview.");
      return;
    }
    setExitDestination(destination);
    setExitSaveFailed(false);
    setExitOpen(true);
  }

  async function saveAndExit() {
    if (exitSaving) return;
    setExitSaving(true);
    let saved = false;
    try {
      saved = await autosave.save({ force: true });
    } catch {
      saved = false;
    } finally {
      setExitSaving(false);
    }

    if (!saved) {
      setExitSaveFailed(true);
      return;
    }

    setExitOpen(false);
    router.push(exitDestination);
  }

  function addHighlight() {
    const article = passageRef.current;
    const selection = window.getSelection();
    if (
      !currentPassage ||
      !article ||
      !selection?.rangeCount ||
      selection.isCollapsed
    ) {
      setError("Select text in the passage before adding a highlight.");
      return;
    }
    const range = selection.getRangeAt(0);
    if (!article.contains(range.commonAncestorContainer)) {
      setError("Highlights can only be added to the current passage.");
      return;
    }

    const before = range.cloneRange();
    before.selectNodeContents(article);
    before.setEnd(range.startContainer, range.startOffset);
    const rawStart = before.toString().length;
    const rawEnd = rawStart + range.toString().length;
    if (rawEnd <= rawStart) return;

    setHighlights((current) => {
      const existing = current[currentPassage.order] ?? [];
      const overlapping = existing.filter(
        (highlight) => highlight.start <= rawEnd && highlight.end >= rawStart,
      );
      const start = Math.min(
        rawStart,
        ...overlapping.map((highlight) => highlight.start),
      );
      const end = Math.max(
        rawEnd,
        ...overlapping.map((highlight) => highlight.end),
      );
      const retained = existing.filter(
        (highlight) => !overlapping.includes(highlight),
      );
      return {
        ...current,
        [currentPassage.order]: [
          ...retained,
          {
            id: `${start}-${end}-${Date.now()}`,
            start,
            end,
            text: currentPassage.content.slice(start, end),
          },
        ].sort((left, right) => left.start - right.start),
      };
    });
    setError(null);
    selection.removeAllRanges();
  }

  function removeHighlight(highlightId: string) {
    if (!currentPassage) return;
    setHighlights((current) => ({
      ...current,
      [currentPassage.order]: (current[currentPassage.order] ?? []).filter(
        (highlight) => highlight.id !== highlightId,
      ),
    }));
  }

  function rememberScrollPosition(pane: ReadingPane, scrollTop: number) {
    if (!currentPassage) return;
    const current = scrollPositionsRef.current[currentPassage.order] ?? {
      passage: 0,
      questions: 0,
    };
    scrollPositionsRef.current[currentPassage.order] = {
      ...current,
      [pane]: scrollTop,
    };
    try {
      window.sessionStorage.setItem(
        readingScrollStorageKey(test.id, attemptStorageIdentity),
        JSON.stringify(scrollPositionsRef.current),
      );
    } catch {
      // The ref preserves the position until this page is closed.
    }
  }

  if (!currentQuestion || !currentPassage) {
    return (
      <section className="mx-auto grid max-w-xl justify-items-center gap-3 px-6 py-16 text-center">
        <PrepNovaStateIllustration name="empty-tests" className="h-48 w-auto" />
        <h1 className="text-xl font-bold text-foreground">
          No reading questions are available
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          This published activity does not currently contain a supported passage
          and question set.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => requestExit("/tests/reading")}
        >
          Return to Reading tests
        </Button>
      </section>
    );
  }

  return (
    <div className="min-h-svh w-full text-foreground lg:flex lg:h-svh lg:flex-col lg:overflow-hidden">
      <header className="sticky top-0 z-40 shrink-0 border-b border-border/70 bg-white/95 shadow-[0_8px_24px_rgba(15,35,70,0.06)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-2.5 sm:px-6">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">
              IELTS Reading
            </p>
            <h1 className="truncate text-sm font-semibold text-foreground">
              {test.title}
            </h1>
          </div>
          <span
            role="timer"
            aria-label={`${formatTime(secondsRemaining)} remaining`}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-1.5 text-lg font-bold tabular-nums ${
              secondsRemaining <= 300
                ? "bg-destructive/10 text-destructive"
                : "bg-muted/70 text-foreground"
            }`}
          >
            <PrepNovaIcon name="timer" className="h-4 w-4" />
            {formatTime(secondsRemaining)}
            <span className="hidden text-xs font-semibold text-muted-foreground sm:inline">
              left
            </span>
          </span>
          <div className="flex items-center justify-end gap-2">
            <span className="hidden text-xs md:inline-flex">
              <AttemptSaveStatus
                phase={autosave.phase}
                lastSavedAt={autosave.lastSavedAt}
                error={autosave.saveError}
                onRetry={() => void autosave.save({ force: true })}
              />
            </span>
            <div
              className="hidden min-h-10 items-center rounded-lg border border-border bg-white p-1 sm:inline-flex"
              role="group"
              aria-label="Passage text size"
            >
              {[14, 16, 18].map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={passageTextSize === size}
                  aria-label={`Text size ${size}`}
                  onClick={() => setPassageTextSize(size)}
                  className={`grid h-8 w-8 place-items-center rounded-md font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    passageTextSize === size
                      ? "bg-reading text-white"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                  style={{ fontSize: `${size - 3}px` }}
                >
                  A
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => requestExit("/tests/reading")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-bold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <PrepNovaIcon name="save" className="h-3.5 w-3.5 text-primary" />
              <span className="hidden sm:inline">Save &amp; exit</span>
              <span className="sm:hidden">Exit</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] gap-2 px-4 pt-4 sm:px-6 lg:hidden">
        <div
          className="grid grid-cols-2 rounded-md border border-border bg-muted p-1"
          aria-label="Reading workspace pane"
        >
          <button
            type="button"
            aria-pressed={activePane === "passage"}
            aria-controls="reading-passage-pane"
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activePane === "passage"
                ? "bg-white text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActivePane("passage")}
          >
            <PrepNovaIcon name="reading" className="h-4 w-4" />
            Passage
          </button>
          <button
            type="button"
            aria-pressed={activePane === "questions"}
            aria-controls="reading-questions-pane"
            className={`inline-flex min-h-11 items-center justify-center gap-2 rounded px-3 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              activePane === "questions"
                ? "bg-white text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            }`}
            onClick={() => setActivePane("questions")}
          >
            <PrepNovaIcon name="all-tests" className="h-4 w-4" />
            Questions
          </button>
        </div>
        <p className="text-xs leading-5 text-muted-foreground">
          Practice mode uses one pane at this width. Switching panes preserves
          your place.
        </p>
      </div>

      <main
        ref={workspaceRef}
        className="mx-auto grid w-full max-w-[1440px] gap-4 px-4 py-4 sm:px-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,var(--reading-passage))_12px_minmax(400px,var(--reading-questions))] lg:grid-rows-[minmax(0,1fr)] lg:gap-0 lg:py-3"
        style={
          {
            "--reading-passage": `${passagePanePercent}fr`,
            "--reading-questions": `${100 - passagePanePercent}fr`,
          } as CSSProperties
        }
      >
        <section
          id="reading-passage-pane"
          className={`${activePane === "passage" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden rounded-[18px] border border-border bg-white shadow-card lg:flex lg:rounded-r-none`}
        >
          <div
            ref={passageScrollRef}
            className="h-[calc(100svh-15rem)] min-h-[420px] overflow-y-auto px-5 py-4 lg:h-auto lg:min-h-0 lg:flex-1"
            onScroll={(event) =>
              rememberScrollPosition("passage", event.currentTarget.scrollTop)
            }
          >
            <header className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.06em] text-reading-strong">
                Reading Passage {currentPassage.order}
              </p>
              <h2 className="mt-1 text-xl font-semibold text-foreground">
                {currentPassage.title}
              </h2>
            </header>
            <article
              ref={passageRef}
              tabIndex={0}
              aria-label={`${currentPassage.title}. Select text with a pointer or keyboard, then use Highlight selection.`}
              className="prose prose-sm max-w-none whitespace-pre-line leading-[1.8] text-foreground selection:bg-yellow-200 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              style={{ fontSize: `${passageTextSize}px` }}
            >
              {renderHighlightedText(
                currentPassage.content,
                highlights[currentPassage.order] ?? [],
                currentPassage.formatting,
              )}
            </article>
          </div>
          <details className="group shrink-0 border-t border-border bg-white">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="inline-flex items-center gap-2">
                <PrepNovaIcon
                  name="edit"
                  className="h-4 w-4 text-reading-strong"
                />
                Notes and highlights
              </span>
              <span className="text-xs font-medium text-muted-foreground">
                {(highlights[currentPassage.order] ?? []).length} saved
              </span>
            </summary>
            <div className="grid gap-3 border-t border-border p-4">
              <div className="flex justify-end">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={addHighlight}
                >
                  <PrepNovaIcon name="edit" className="h-4 w-4" />
                  Highlight selection
                </Button>
              </div>
              <textarea
                className="min-h-20 rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={notes[currentPassage.order] ?? ""}
                onChange={(event) =>
                  setNotes((current) => ({
                    ...current,
                    [currentPassage.order]: event.target.value,
                  }))
                }
                aria-label={`Private notes for ${currentPassage.title}`}
                placeholder="Private notes for this passage"
              />
              {(highlights[currentPassage.order] ?? []).length ? (
                <div className="grid gap-2">
                  {(highlights[currentPassage.order] ?? []).map((highlight) => (
                    <div
                      key={highlight.id}
                      className="flex items-start justify-between gap-3 rounded-md bg-warning-subtle px-3 py-2 text-sm"
                    >
                      <span className="min-w-0">{highlight.text}</span>
                      <button
                        type="button"
                        className="shrink-0 rounded px-2 py-1 font-semibold text-warning hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        onClick={() => removeHighlight(highlight.id)}
                        aria-label={`Remove highlight: ${highlight.text.slice(0, 40)}`}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="w-fit"
                    onClick={() =>
                      setHighlights((current) => ({
                        ...current,
                        [currentPassage.order]: [],
                      }))
                    }
                  >
                    Clear passage highlights
                  </Button>
                </div>
              ) : null}
            </div>
          </details>
        </section>

        <div
          role="separator"
          tabIndex={0}
          aria-label="Resize passage and questions"
          aria-orientation="vertical"
          aria-valuemin={38}
          aria-valuemax={64}
          aria-valuenow={Math.round(passagePanePercent)}
          className="group relative hidden cursor-col-resize touch-none bg-border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:block"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            resizeReadingPanes(event.clientX);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              resizeReadingPanes(event.clientX);
            }
          }}
          onPointerUp={(event) =>
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              setPassagePanePercent((value) => Math.max(38, value - 2));
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              setPassagePanePercent((value) => Math.min(64, value + 2));
            } else if (event.key === "Home") {
              event.preventDefault();
              setPassagePanePercent(38);
            } else if (event.key === "End") {
              event.preventDefault();
              setPassagePanePercent(64);
            }
          }}
        >
          <span className="absolute left-1/2 top-1/2 h-16 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/35 transition group-hover:bg-reading group-focus-visible:bg-reading" />
        </div>

        <section
          id="reading-questions-pane"
          className={`${activePane === "questions" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden rounded-[18px] border border-border bg-white shadow-card lg:flex lg:rounded-l-none`}
        >
          <div
            ref={questionsScrollRef}
            className="h-[calc(100svh-15rem)] min-h-[420px] overflow-y-auto p-4 lg:h-auto lg:min-h-0 lg:flex-1"
            onScroll={(event) =>
              rememberScrollPosition("questions", event.currentTarget.scrollTop)
            }
          >
            <div className="flex items-center gap-3 px-3 pb-1 pt-2">
              <span className="rounded-full bg-reading-subtle px-3 py-1 text-xs font-bold text-reading-strong">
                Questions{" "}
                {getQuestionNumber(questions, currentPassageQuestions[0].id)}-
                {getQuestionNumber(
                  questions,
                  currentPassageQuestions[currentPassageQuestions.length - 1]
                    .id,
                )}
              </span>
              <span className="text-sm font-semibold text-foreground">
                Passage {currentPassage.order}
              </span>
            </div>
            {currentPassage.instructions.trim() &&
            !currentPassage.groups?.length ? (
              <div className="mx-3 mt-2 rounded-lg bg-primary-subtle/55 px-4 py-3 text-sm leading-6 text-foreground">
                {currentPassage.instructions}
              </div>
            ) : null}
            <fieldset
              disabled={secondsRemaining === 0 || isPending}
              className="border-0 p-0"
            >
              <legend className="sr-only">
                Passage {currentPassage.order} answer controls
              </legend>
              {currentPassage.groups?.length ? (
                <div className="space-y-4 p-3">
                  {currentPassage.groups!.map((group) => (
                    <GroupRenderer
                      key={group.id}
                      group={group}
                      questions={currentPassageQuestions.map((q) => ({
                        id: q.id,
                        prompt: q.prompt,
                        groupId: q.authored?.groupId ?? "",
                        number: q.authored?.number ?? q.order,
                        options: q.authored?.options ?? [],
                      }))}
                      values={Object.fromEntries(
                        Object.entries(answers).map(([id, answer]) => [
                          id,
                          answer.value,
                        ]),
                      )}
                      onChange={(id, value) => setAnswer(id, value, null)}
                      onFocus={(id) =>
                        setCurrentIndex(questions.findIndex((q) => q.id === id))
                      }
                    />
                  ))}
                </div>
              ) : (
                <ReadingQuestionGroup
                  questions={currentPassageQuestions}
                  allQuestions={questions}
                  answers={answers}
                  currentIndex={safeCurrentIndex}
                  onAnswer={setAnswer}
                  onJump={setCurrentIndex}
                />
              )}
            </fieldset>
          </div>
        </section>
      </main>

      {error ? (
        <div className="mx-auto max-w-[1500px] px-4 pb-3 sm:px-6 lg:px-8">
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        </div>
      ) : null}

      <footer className="sticky bottom-0 z-40 shrink-0 border-t border-border bg-white/95 shadow-[0_-8px_24px_rgba(16,24,40,0.06)] backdrop-blur-xl">
        <div className="mx-auto max-w-[1440px] lg:flex lg:items-center lg:gap-4 lg:px-6">
          <QuestionNavigator
            questions={questions}
            answers={answers}
            currentIndex={safeCurrentIndex}
            onJump={setCurrentIndex}
          />
          <div className="mx-auto grid max-w-[1440px] gap-2 px-4 py-3 sm:grid-cols-[auto_1fr_auto_auto] sm:px-6 lg:mx-0 lg:flex lg:shrink-0 lg:px-0 lg:py-2.5">
            <Button
              type="button"
              variant="outline"
              disabled={safeCurrentIndex === 0}
              onClick={() => setCurrentIndex((index) => Math.max(index - 1, 0))}
            >
              <PrepNovaIcon
                name="chevron-right"
                className="h-4 w-4 rotate-180"
              />
              Previous
            </Button>
            <Button
              type="button"
              variant={currentAnswer.markedForReview ? "secondary" : "outline"}
              disabled={secondsRemaining === 0 || isPending}
              onClick={() => toggleReview(currentQuestion.id)}
              className="sm:w-fit"
              aria-pressed={currentAnswer.markedForReview}
            >
              <PrepNovaIcon name="bookmark" className="h-4 w-4" />
              Mark for Review
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={safeCurrentIndex === questions.length - 1}
              onClick={() =>
                setCurrentIndex((index) =>
                  Math.min(index + 1, questions.length - 1),
                )
              }
            >
              Next
              <PrepNovaIcon name="chevron-right" className="h-4 w-4" />
            </Button>
            <Button type="button" disabled={isPending} onClick={() => submit()}>
              <PrepNovaIcon name="check" className="h-4 w-4" />
              Review &amp; submit
            </Button>
          </div>
        </div>
      </footer>
      <SubmissionReviewDialog
        open={reviewOpen}
        answered={answeredCount}
        total={questions.length}
        marked={markedCount}
        submitting={isPending}
        onClose={() => setReviewOpen(false)}
        onConfirm={() => submit({ force: true })}
      />
      <ExitAttemptDialog
        open={exitOpen}
        saving={exitSaving}
        saveFailed={exitSaveFailed}
        saveMessage={
          autosave.phase === "offline"
            ? "You are offline, so your latest changes are still queued."
            : autosave.saveError
        }
        onClose={() => {
          if (exitSaving) return;
          setExitOpen(false);
          setExitSaveFailed(false);
        }}
        onSaveAndExit={() => void saveAndExit()}
        onExitWithoutSaving={() => router.push(exitDestination)}
      />
    </div>
  );
}

function ReadingQuestionGroup({
  questions,
  allQuestions,
  answers,
  currentIndex,
  onAnswer,
  onJump,
}: {
  questions: {
    id: string;
    prompt: string;
    questionType: string;
    options: { id: string; text: string }[];
  }[];
  allQuestions: { id: string }[];
  answers: Record<
    string,
    { value: string; selectedOptionId: string | null; markedForReview: boolean }
  >;
  currentIndex: number;
  onAnswer: (
    questionId: string,
    value: string,
    selectedOptionId?: string | null,
  ) => void;
  onJump: (index: number) => void;
}) {
  const groupedByType = questions.reduce<Record<string, typeof questions>>(
    (acc, question) => {
      acc[question.questionType] = [
        ...(acc[question.questionType] ?? []),
        question,
      ];
      return acc;
    },
    {},
  );

  return (
    <div className="grid gap-8">
      {Object.entries(groupedByType).map(([type, typeQuestions]) => (
        <div key={type} className="grid gap-4">
          <header className="grid gap-2">
            <h3 className="text-base font-bold text-foreground">
              Questions {getQuestionNumber(allQuestions, typeQuestions[0].id)}–
              {getQuestionNumber(
                allQuestions,
                typeQuestions[typeQuestions.length - 1].id,
              )}
            </h3>
            <p className="rounded-lg border-l-4 border-primary/40 bg-muted/50 px-3 py-2.5 text-sm leading-6 text-muted-foreground">
              {readingQuestionTypeInstructions[type] ??
                readingQuestionTypeLabels[type] ??
                type}
            </p>
          </header>
          <QuestionTypeBlock
            type={type}
            questions={typeQuestions}
            allQuestions={allQuestions}
            answers={answers}
            currentIndex={currentIndex}
            onAnswer={onAnswer}
            onJump={onJump}
          />
        </div>
      ))}
    </div>
  );
}

function QuestionTypeBlock({
  type,
  questions,
  allQuestions,
  answers,
  currentIndex,
  onAnswer,
  onJump,
}: {
  type: string;
  questions: {
    id: string;
    prompt: string;
    questionType: string;
    options: { id: string; text: string }[];
  }[];
  allQuestions: { id: string }[];
  answers: Record<string, { value: string; selectedOptionId: string | null }>;
  currentIndex: number;
  onAnswer: (
    questionId: string,
    value: string,
    selectedOptionId?: string | null,
  ) => void;
  onJump: (index: number) => void;
}) {
  if (type === "TABLE_COMPLETION") {
    return (
      <div className="overflow-x-auto rounded-md border border-border">
        <table className="w-full min-w-[500px] text-sm">
          <thead className="bg-muted text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Question</th>
              <th className="px-3 py-2 font-medium">Answer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {questions.map((question) => (
              <tr key={question.id}>
                <td className="px-3 py-2">{question.prompt}</td>
                <td className="px-3 py-2">
                  <QuestionInput
                    question={question}
                    allQuestions={allQuestions}
                    answers={answers}
                    currentIndex={currentIndex}
                    onAnswer={onAnswer}
                    onJump={onJump}
                    compact
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (isUnsupportedRichMediaQuestionType(type)) {
    return (
      <div
        role="alert"
        className="grid gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
      >
        <p className="font-semibold">This question group is unavailable.</p>
        <p>
          Its required visual or structured source is missing, so it cannot be
          completed or scored reliably.
        </p>
        <p className="font-medium">
          Use “Exit test” above to save and return to Reading tests.
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {questions.map((question) => (
        <QuestionInput
          key={question.id}
          question={question}
          allQuestions={allQuestions}
          answers={answers}
          currentIndex={currentIndex}
          onAnswer={onAnswer}
          onJump={onJump}
        />
      ))}
    </div>
  );
}

function QuestionInput({
  question,
  allQuestions,
  answers,
  currentIndex,
  onAnswer,
  onJump,
  compact = false,
}: {
  question: {
    id: string;
    prompt: string;
    questionType: string;
    options: { id: string; text: string }[];
  };
  allQuestions: { id: string }[];
  answers: Record<string, { value: string; selectedOptionId: string | null }>;
  currentIndex: number;
  onAnswer: (
    questionId: string,
    value: string,
    selectedOptionId?: string | null,
  ) => void;
  onJump: (index: number) => void;
  compact?: boolean;
}) {
  const answer = answers[question.id] ?? { value: "", selectedOptionId: null };
  const questionNumber = getQuestionNumber(allQuestions, question.id);
  const current = allQuestions[currentIndex]?.id === question.id;
  const fixedOptions = getFixedOptions(question.questionType);
  const options = question.options.length
    ? question.options.map((option) => ({ id: option.id, text: option.text }))
    : fixedOptions.map((text) => ({ id: text, text }));

  if (!question.options.length && fixedOptions.length) {
    return (
      <div
        role="radiogroup"
        aria-label={`Question ${questionNumber}: ${question.prompt}`}
        className={`grid gap-3 rounded-lg border p-3.5 ${current ? "border-primary" : "border-border"}`}
      >
        <p className="flex gap-3 text-[0.95rem] leading-6 text-foreground">
          <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-primary-subtle px-1.5 text-xs font-bold text-primary">
            {questionNumber}
          </span>
          <span>{question.prompt}</span>
        </p>
        <div className="flex flex-wrap gap-2 pl-9">
          {fixedOptions.map((choice) => {
            const selected = answer.value === choice;
            return (
              <label
                key={choice}
                className={`cursor-pointer rounded-lg border px-3.5 py-1.5 text-sm font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-white text-foreground hover:border-primary/40 hover:bg-primary-subtle"
                }`}
              >
                <input
                  type="radio"
                  name={question.id}
                  checked={selected}
                  className="sr-only"
                  onChange={() => {
                    onJump(questionNumber - 1);
                    onAnswer(question.id, choice, null);
                  }}
                />
                {choice}
              </label>
            );
          })}
        </div>
      </div>
    );
  }

  if (options.length) {
    return (
      <div
        role="group"
        aria-label={`Question ${questionNumber}: ${question.prompt}`}
        className={`grid gap-2 rounded-lg border p-3.5 ${current ? "border-primary" : "border-border"}`}
      >
        <p className="flex gap-3 text-[0.95rem] leading-6 text-foreground">
          <span className="grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-primary-subtle px-1.5 text-xs font-bold text-primary">
            {questionNumber}
          </span>
          <span>{question.prompt}</span>
        </p>
        {options.map((option) => {
          const selected =
            answer.selectedOptionId === option.id ||
            answer.value === option.text;

          return (
            <label
              key={option.id}
              className={`flex cursor-pointer items-center gap-3 rounded-md border p-3 text-sm transition ${
                selected
                  ? "border-primary bg-secondary text-secondary-foreground"
                  : "border-border bg-white text-foreground hover:bg-muted"
              }`}
            >
              <input
                type="radio"
                name={question.id}
                checked={selected}
                onChange={() => {
                  onJump(questionNumber - 1);
                  onAnswer(
                    question.id,
                    option.text,
                    question.options.length ? option.id : null,
                  );
                }}
              />
              <span>{option.text}</span>
            </label>
          );
        })}
      </div>
    );
  }

  if (compact) {
    return (
      <Input
        value={answer.value}
        onChange={(event) => onAnswer(question.id, event.target.value, null)}
        onFocus={() => onJump(questionNumber - 1)}
        aria-label={`Answer for question ${questionNumber}: ${question.prompt}`}
        placeholder={getInputPlaceholder(question.questionType)}
        autoComplete="off"
      />
    );
  }

  return (
    <label
      className={`grid gap-2 rounded-md border p-3 text-sm font-medium text-foreground ${
        current ? "border-primary" : "border-border"
      }`}
    >
      <span>
        {questionNumber}. {renderPromptWithBlank(question.prompt)}
      </span>
      <Input
        value={answer.value}
        onChange={(event) => onAnswer(question.id, event.target.value, null)}
        onFocus={() => onJump(questionNumber - 1)}
        placeholder={getInputPlaceholder(question.questionType)}
        autoComplete="off"
      />
    </label>
  );
}

function QuestionNavigator({
  questions,
  answers,
  currentIndex,
  onJump,
}: {
  questions: { id: string; passageOrder: number }[];
  answers: Record<
    string,
    { value: string; selectedOptionId: string | null; markedForReview: boolean }
  >;
  currentIndex: number;
  onJump: (index: number) => void;
}) {
  const grouped = questions.reduce<Record<number, typeof questions>>(
    (acc, question) => {
      acc[question.passageOrder] = [
        ...(acc[question.passageOrder] ?? []),
        question,
      ];
      return acc;
    },
    {},
  );

  return (
    <nav
      className="mx-auto flex max-w-[1440px] items-center gap-4 overflow-x-auto border-b border-border/70 px-4 py-2 sm:px-6 lg:mx-0 lg:min-w-0 lg:flex-1 lg:border-b-0 lg:px-0"
      aria-label="Reading question navigator"
    >
      <span className="shrink-0 text-xs font-bold text-foreground">
        Questions
      </span>
      <div className="flex min-w-max items-center gap-4">
        {Object.entries(grouped).map(([passage, passageQuestions]) => (
          <div key={passage} className="flex items-center gap-1.5">
            <span className="mr-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              P{passage}
            </span>
            <div className="flex items-center gap-1.5">
              {passageQuestions.map((question) => {
                const index = questions.findIndex(
                  (item) => item.id === question.id,
                );
                const answer = answers[question.id];
                const current = index === currentIndex;
                const answered = isAnswered(answer);
                const reviewed = Boolean(answer?.markedForReview);

                return (
                  <button
                    key={question.id}
                    type="button"
                    className={[
                      "relative grid h-8 w-8 place-items-center rounded-md border text-xs font-bold transition",
                      current
                        ? "border-primary bg-primary text-primary-foreground"
                        : answered
                          ? "border-primary/30 bg-secondary text-secondary-foreground"
                          : "border-border bg-white text-muted-foreground hover:bg-muted",
                      reviewed ? "ring-2 ring-primary/30" : "",
                    ].join(" ")}
                    onClick={() => onJump(index)}
                    aria-label={`Question ${index + 1}, ${current ? "current, " : ""}${answered ? "answered" : "unanswered"}${reviewed ? ", marked for review" : ""}`}
                    aria-current={current ? "step" : undefined}
                  >
                    {index + 1}
                    {answered ? (
                      <PrepNovaIcon
                        name="check"
                        className="absolute -right-1 -top-1 h-3 w-3 rounded-full bg-white text-primary"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <span className="sr-only">
        Filled buttons are answered; outlined buttons marked with a ring are
        saved for review.
      </span>
    </nav>
  );
}

function getFixedOptions(questionType: string) {
  if (questionType === "TRUE_FALSE_NOT_GIVEN")
    return ["TRUE", "FALSE", "NOT GIVEN"];
  if (questionType === "YES_NO_NOT_GIVEN") return ["YES", "NO", "NOT GIVEN"];
  return [];
}

function annotationStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-annotations:${testId}:${attemptIdentity}`;
}

function legacyAnnotationStorageKey(testId: string) {
  return `prepnova:reading-annotations:${testId}`;
}

function readingPaneStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-pane:${testId}:${attemptIdentity}`;
}

function readingScrollStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-scroll:${testId}:${attemptIdentity}`;
}

function parseStoredAnnotations(
  stored: string,
  passages: { order: number; content: string }[],
): {
  notes: Record<number, string>;
  highlights: Record<number, PassageHighlight[]>;
} | null {
  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    return null;
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;

  const rawNotes = (value as { notes?: unknown }).notes;
  const rawHighlights = (value as { highlights?: unknown }).highlights;
  if (
    rawNotes != null &&
    (!rawNotes || typeof rawNotes !== "object" || Array.isArray(rawNotes))
  ) {
    return null;
  }
  if (
    rawHighlights != null &&
    (!rawHighlights ||
      typeof rawHighlights !== "object" ||
      Array.isArray(rawHighlights))
  ) {
    return null;
  }

  const notes: Record<number, string> = {};
  const highlights: Record<number, PassageHighlight[]> = {};
  for (const passage of passages) {
    const note = (rawNotes as Record<string, unknown> | undefined)?.[
      String(passage.order)
    ];
    if (typeof note === "string") notes[passage.order] = note.slice(0, 20_000);

    const passageHighlights = (
      rawHighlights as Record<string, unknown> | undefined
    )?.[String(passage.order)];
    if (passageHighlights == null) continue;
    if (!Array.isArray(passageHighlights)) return null;

    highlights[passage.order] = passageHighlights
      .filter(isStoredHighlight)
      .map((highlight) => ({
        id: highlight.id.slice(0, 200),
        start: highlight.start,
        end: highlight.end,
        text: passage.content.slice(highlight.start, highlight.end),
      }))
      .filter(
        (highlight) =>
          highlight.start >= 0 &&
          highlight.end <= passage.content.length &&
          highlight.end > highlight.start,
      )
      .slice(0, 200);
  }

  return { notes, highlights };
}

function isStoredHighlight(value: unknown): value is PassageHighlight {
  return Boolean(
    value &&
    typeof value === "object" &&
    typeof (value as PassageHighlight).id === "string" &&
    Number.isInteger((value as PassageHighlight).start) &&
    Number.isInteger((value as PassageHighlight).end),
  );
}

function isReadingScrollPositions(
  value: unknown,
): value is ReadingScrollPositions {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  return Object.values(value).every(
    (position) =>
      Boolean(position) &&
      typeof position === "object" &&
      typeof (position as { passage?: unknown }).passage === "number" &&
      Number.isFinite((position as { passage: number }).passage) &&
      (position as { passage: number }).passage >= 0 &&
      typeof (position as { questions?: unknown }).questions === "number" &&
      Number.isFinite((position as { questions: number }).questions) &&
      (position as { questions: number }).questions >= 0,
  );
}

function renderHighlightedText(
  content: string,
  highlights: PassageHighlight[],
  formatting: {
    start: number;
    end: number;
    bold: boolean;
    italic: boolean;
  }[] = [],
) {
  if (formatting.length) {
    const boundaries = [
      ...new Set([
        0,
        content.length,
        ...formatting.flatMap((f) => [f.start, f.end]),
        ...highlights.flatMap((h) => [h.start, h.end]),
      ]),
    ]
      .filter((n) => n >= 0 && n <= content.length)
      .sort((a, b) => a - b);
    return boundaries.slice(0, -1).map((start, i) => {
      const end = boundaries[i + 1];
      const format = formatting.find((f) => f.start <= start && f.end >= end);
      const highlight = highlights.some(
        (h) => h.start <= start && h.end >= end,
      );
      return (
        <span
          key={start}
          style={{
            fontWeight: format?.bold ? 700 : undefined,
            fontStyle: format?.italic ? "italic" : undefined,
          }}
          className={highlight ? "bg-warning-subtle" : undefined}
        >
          {content.slice(start, end)}
        </span>
      );
    });
  }
  const valid = highlights
    .filter(
      (highlight) =>
        highlight.start >= 0 &&
        highlight.end <= content.length &&
        highlight.end > highlight.start,
    )
    .sort((left, right) => left.start - right.start);
  if (!valid.length) return content;

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  for (const highlight of valid) {
    if (highlight.start < cursor) continue;
    if (highlight.start > cursor)
      nodes.push(content.slice(cursor, highlight.start));
    nodes.push(
      <mark
        key={highlight.id}
        className="rounded-sm bg-warning-subtle text-foreground"
      >
        {content.slice(highlight.start, highlight.end)}
      </mark>,
    );
    cursor = highlight.end;
  }
  if (cursor < content.length) nodes.push(content.slice(cursor));
  return nodes;
}

function isAnswered(
  answer:
    { value?: string | null; selectedOptionId?: string | null } | undefined,
) {
  return Boolean(answer?.selectedOptionId || answer?.value?.trim());
}

function getInputPlaceholder(questionType: string) {
  if (questionType.includes("MATCHING"))
    return "Enter letter, paragraph, or feature";
  if (questionType.includes("COMPLETION")) return "Complete the gap";
  if (questionType.includes("LABELLING")) return "Enter the label";
  return "Type your answer";
}

function getQuestionNumber(questions: { id: string }[], questionId: string) {
  return questions.findIndex((question) => question.id === questionId) + 1;
}

function renderPromptWithBlank(prompt: string) {
  const parts = prompt.split(/_+/);
  if (parts.length === 1) return prompt;

  return (
    <>
      {parts[0]}
      <span className="mx-1 inline-block min-w-16 border-b border-foreground align-baseline" />
      {parts.slice(1).join("_____")}
    </>
  );
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}
