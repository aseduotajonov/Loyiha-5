"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
  type CSSProperties,
} from "react";
import { PrepNovaStateIllustration } from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AttemptSaveStatus } from "@/components/tests/attempt-save-status";
import {
  CdExamFooter,
  CdExamHeader,
  CdExamScreen,
  CdPartBanner,
  type CdNavPart,
} from "@/components/tests/cd-exam-chrome";
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";
import { SubmissionReviewDialog } from "@/components/tests/submission-review-dialog";
import {
  AnnotationLayer,
  parseAnnotationMap,
  type TextAnnotation,
} from "@/components/tests/text-annotations";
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
  scrollToQuestion,
  type PublicQuestion,
} from "@/components/ielts/group-renderer";
import type { Group } from "@/lib/ielts/model";
import { isUnsupportedRichMediaQuestionType } from "@/lib/question-capabilities";

type ReadingRunnerProps = {
  preview?: boolean;
  mode: "practice";
  /** Where answers are saved and submitted (the full mock posts elsewhere). */
  endpoints?: { save: string; submit: string };
  /** Where "Save & exit" leads. */
  exitHref?: string;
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
  endpoints = {
    save: "/api/reading/attempts",
    submit: "/api/reading/attempts/submit",
  },
  exitHref = "/tests/reading",
  test,
  initialAttemptId,
  initialCurrentQuestionIndex,
  initialTimeRemainingSec,
  initialAnswers,
}: ReadingRunnerProps) {
  const router = useRouter();
  const saveTimer = useRef<number | null>(null);
  const scrollSaveTimer = useRef<number | null>(null);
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
  // CD IELTS-style highlights and notes, per pane: "p1" passage 1, "q1" its questions.
  const [annotations, setAnnotations] = useState<
    Record<string, TextAnnotation[]>
  >({});
  const [activePane, setActivePane] = useState<ReadingPane>("passage");
  const [passagePanePercent, setPassagePanePercent] = useState(52);
  const [passageTextSize, setPassageTextSize] = useState(16);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitDestination, setExitDestination] = useState(exitHref);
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
  const currentPassageOrder = currentQuestion?.passageOrder;
  const currentPassageQuestions = useMemo(
    () =>
      questions.filter(
        (question) => question.passageOrder === currentPassageOrder,
      ),
    [questions, currentPassageOrder],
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
    endpoint: endpoints.save,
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
    let stored: unknown = null;
    try {
      stored = JSON.parse(
        window.sessionStorage.getItem(annotationKey) ??
          window.sessionStorage.getItem(
            annotationStorageKey(test.id, "draft"),
          ) ??
          "null",
      );
    } catch {
      stored = null;
    }
    const timeout = window.setTimeout(() => {
      setAnnotations(
        parseAnnotationMap(
          stored && typeof stored === "object"
            ? (stored as { layers?: unknown }).layers
            : null,
        ),
      );
      annotationsLoaded.current = true;
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [annotationKey, test.id]);

  useEffect(() => {
    if (!annotationsLoaded.current) return;
    try {
      window.sessionStorage.setItem(
        annotationKey,
        JSON.stringify({ layers: annotations }),
      );
      if (attemptStorageIdentity !== "draft") {
        window.sessionStorage.removeItem(
          annotationStorageKey(test.id, "draft"),
        );
      }
    } catch {
      // In-memory annotations remain usable when browser storage is unavailable or full.
    }
  }, [annotationKey, annotations, attemptStorageIdentity, test.id]);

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

  const currentQuestionId = currentQuestion?.id;
  const shownQuestionId = useRef(currentQuestionId);
  useEffect(() => {
    if (shownQuestionId.current === currentQuestionId) return;
    shownQuestionId.current = currentQuestionId;
    // After the passage's saved scroll position is restored (a 0 ms timer above).
    const timer = window.setTimeout(
      () => scrollToQuestion(questionsScrollRef.current, currentQuestionId),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [currentQuestionId]);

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

  const setAnswer = useCallback(
    (
      questionId: string,
      value: string,
      selectedOptionId: string | null = null,
    ) => {
      setAnswers((current) => ({
        ...current,
        [questionId]: {
          value,
          selectedOptionId,
          markedForReview: Boolean(current[questionId]?.markedForReview),
        },
      }));
    },
    [],
  );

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
        const response = await fetchAttemptRequest(endpoints.submit, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testId: test.id,
            attemptId: autosave.getAttemptId(),
            currentQuestionIndex: safeCurrentIndex,
            timeRemainingSec: secondsRemaining,
            answers: serializedAnswers,
          }),
        });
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
    // Writing storage on every scroll event makes scrolling stutter: persist once it settles.
    if (scrollSaveTimer.current) window.clearTimeout(scrollSaveTimer.current);
    scrollSaveTimer.current = window.setTimeout(() => {
      try {
        window.sessionStorage.setItem(
          readingScrollStorageKey(test.id, attemptStorageIdentity),
          JSON.stringify(scrollPositionsRef.current),
        );
      } catch {
        // The ref preserves the position until this page is closed.
      }
    }, 250);
  }

  // The exam timer re-renders the runner every second. Keep the passage and
  // the question list as the same elements across those ticks, so React skips
  // them and scrolling stays smooth; they rebuild only when their data moves.
  const passageBody = useMemo(
    () =>
      currentPassage
        ? renderPassageText(currentPassage.content, currentPassage.formatting)
        : null,
    [currentPassage],
  );
  const answersLocked = secondsRemaining === 0 || isPending;
  const questionsBody = useMemo(
    () =>
      currentPassage && currentPassageQuestions.length ? (
        <>
          <h3 className="px-3 pb-1 pt-2 text-base font-bold">
            Questions{" "}
            {getQuestionNumber(questions, currentPassageQuestions[0].id)}–
            {getQuestionNumber(
              questions,
              currentPassageQuestions[currentPassageQuestions.length - 1].id,
            )}
          </h3>
          {currentPassage.instructions.trim() &&
          !currentPassage.groups?.length ? (
            <div className="mx-3 mt-2 px-1 text-sm italic leading-6">
              {currentPassage.instructions}
            </div>
          ) : null}
          <fieldset disabled={answersLocked} className="border-0 p-0">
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
                    currentId={currentQuestionId}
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
        </>
      ) : null,
    [
      currentPassage,
      currentPassageQuestions,
      questions,
      answers,
      currentQuestionId,
      safeCurrentIndex,
      answersLocked,
      setAnswer,
    ],
  );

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
          onClick={() => requestExit(exitHref)}
        >
          Return to Reading tests
        </Button>
      </section>
    );
  }

  const firstPassageNumber = getQuestionNumber(
    questions,
    currentPassageQuestions[0]?.id ?? "",
  );
  const lastPassageNumber = getQuestionNumber(
    questions,
    currentPassageQuestions[currentPassageQuestions.length - 1]?.id ?? "",
  );
  const navParts: CdNavPart[] = test.passages.map((passage) => ({
    key: passage.id,
    label: `Part ${passage.order}`,
    questions: questions.flatMap((question, index) =>
      question.passageOrder === passage.order
        ? [
            {
              index,
              number: index + 1,
              answered: isAnswered(answers[question.id]),
              marked: Boolean(answers[question.id]?.markedForReview),
            },
          ]
        : [],
    ),
  }));
  const paneTab = (pane: ReadingPane, label: string) => (
    <button
      type="button"
      aria-pressed={activePane === pane}
      aria-controls={`reading-${pane}-pane`}
      className={`min-h-10 flex-1 border border-[color:var(--cd-line)] text-sm font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] ${
        activePane === pane
          ? "bg-[var(--cd-ink)] text-[color:var(--cd-on-ink)]"
          : "bg-[var(--cd-bg)] text-[color:var(--cd-muted)]"
      }`}
      onClick={() => setActivePane(pane)}
    >
      {label}
    </button>
  );

  return (
    <CdExamScreen inline={preview}>
      <CdExamHeader
        skill="Reading"
        title={test.title}
        secondsRemaining={secondsRemaining}
        status={
          <AttemptSaveStatus
            phase={autosave.phase}
            lastSavedAt={autosave.lastSavedAt}
            error={autosave.saveError}
            onRetry={() => void autosave.save({ force: true })}
          />
        }
        textSize={passageTextSize}
        onTextSize={setPassageTextSize}
        onExit={() => requestExit(exitHref)}
      />

      <CdPartBanner part={`Part ${currentPassage.order}`}>
        Read the text and answer questions {firstPassageNumber}–
        {lastPassageNumber}.
      </CdPartBanner>

      <div className="flex shrink-0 gap-0 px-4 pt-3 sm:px-6 lg:hidden">
        {paneTab("passage", "Passage")}
        {paneTab("questions", "Questions")}
      </div>

      <main
        ref={workspaceRef}
        className="grid min-h-0 flex-1 px-4 py-3 sm:px-6 lg:grid-cols-[minmax(0,var(--reading-passage))_14px_minmax(400px,var(--reading-questions))] lg:grid-rows-[minmax(0,1fr)]"
        style={
          {
            "--reading-passage": `${passagePanePercent}fr`,
            "--reading-questions": `${100 - passagePanePercent}fr`,
          } as CSSProperties
        }
      >
        <section
          id="reading-passage-pane"
          className={`${activePane === "passage" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden lg:flex`}
        >
          <div
            ref={passageScrollRef}
            className="exam-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-6 pr-2 lg:pr-5"
            onScroll={(event) =>
              rememberScrollPosition("passage", event.currentTarget.scrollTop)
            }
          >
            <header className="mb-4">
              <h2 className="text-xl font-bold">{currentPassage.title}</h2>
            </header>
            <article
              ref={passageRef}
              tabIndex={0}
              aria-label={`${currentPassage.title}. Select text and right-click to highlight it or add a note.`}
              className="max-w-none whitespace-pre-line leading-[1.8] text-[color:var(--cd-ink)] selection:bg-[var(--cd-highlight)] focus-visible:outline-none"
              style={{ fontSize: `${passageTextSize}px` }}
            >
              {passageBody}
            </article>
          </div>
          <AnnotationLayer
            layerId={`reading-p${currentPassage.order}`}
            containerRef={passageRef}
            items={annotations[`p${currentPassage.order}`] ?? []}
            onChange={(next) =>
              setAnnotations((current) => ({
                ...current,
                [`p${currentPassage.order}`]: next,
              }))
            }
          />
        </section>

        <div
          role="separator"
          tabIndex={0}
          aria-label="Resize passage and questions"
          aria-orientation="vertical"
          aria-valuemin={38}
          aria-valuemax={64}
          aria-valuenow={Math.round(passagePanePercent)}
          className="group relative hidden cursor-col-resize touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] lg:block"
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
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--cd-line)]" />
          <span className="absolute left-1/2 top-1/2 grid h-7 w-3.5 -translate-x-1/2 -translate-y-1/2 place-items-center border border-[color:var(--cd-line)] bg-[var(--cd-bg)] text-[9px] leading-none text-[color:var(--cd-muted)]">
            ⋮
          </span>
        </div>

        <section
          id="reading-questions-pane"
          className={`${activePane === "questions" ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden lg:flex`}
        >
          <div
            ref={questionsScrollRef}
            className="exam-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain pb-6 lg:pl-3"
            onScroll={(event) =>
              rememberScrollPosition("questions", event.currentTarget.scrollTop)
            }
          >
            {/* Questions use fixed rem sizes, so scale them as a whole to
                follow the same text-size control as the passage. */}
            <div style={{ zoom: passageTextSize / 16 }}>{questionsBody}</div>
          </div>
          <AnnotationLayer
            layerId={`reading-q${currentPassage.order}`}
            containerRef={questionsScrollRef}
            items={annotations[`q${currentPassage.order}`] ?? []}
            onChange={(next) =>
              setAnnotations((current) => ({
                ...current,
                [`q${currentPassage.order}`]: next,
              }))
            }
          />
        </section>
      </main>

      {error ? (
        <div className="shrink-0 px-4 pb-2 sm:px-6">
          <div
            role="alert"
            className="border border-[color:var(--cd-error-line)] bg-[var(--cd-error-bg)] p-3 text-sm text-[color:var(--cd-danger)]"
          >
            {error}
          </div>
        </div>
      ) : null}

      <CdExamFooter
        parts={navParts}
        currentIndex={safeCurrentIndex}
        totalQuestions={questions.length}
        marked={currentAnswer.markedForReview}
        reviewDisabled={secondsRemaining === 0 || isPending}
        submitting={isPending}
        onJump={(index) =>
          setCurrentIndex(Math.min(Math.max(index, 0), questions.length - 1))
        }
        onToggleReview={() => toggleReview(currentQuestion.id)}
        onSubmit={() => submit()}
      />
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
    </CdExamScreen>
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
        className="grid gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100"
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

function getFixedOptions(questionType: string) {
  if (questionType === "TRUE_FALSE_NOT_GIVEN")
    return ["TRUE", "FALSE", "NOT GIVEN"];
  if (questionType === "YES_NO_NOT_GIVEN") return ["YES", "NO", "NOT GIVEN"];
  return [];
}

function annotationStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-annotations:${testId}:${attemptIdentity}`;
}

function readingPaneStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-pane:${testId}:${attemptIdentity}`;
}

function readingScrollStorageKey(testId: string, attemptIdentity: string) {
  return `prepnova:reading-scroll:${testId}:${attemptIdentity}`;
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

/** Passage text with its imported bold/italic runs. */
function renderPassageText(
  content: string,
  formatting: {
    start: number;
    end: number;
    bold: boolean;
    italic: boolean;
  }[] = [],
) {
  if (!formatting.length) return content;
  const boundaries = [
    ...new Set([
      0,
      content.length,
      ...formatting.flatMap((f) => [f.start, f.end]),
    ]),
  ]
    .filter((n) => n >= 0 && n <= content.length)
    .sort((a, b) => a - b);
  return boundaries.slice(0, -1).map((start, i) => {
    const end = boundaries[i + 1];
    const format = formatting.find((f) => f.start <= start && f.end >= end);
    return (
      <span
        key={start}
        style={{
          fontWeight: format?.bold ? 700 : undefined,
          fontStyle: format?.italic ? "italic" : undefined,
        }}
      >
        {content.slice(start, end)}
      </span>
    );
  });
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
