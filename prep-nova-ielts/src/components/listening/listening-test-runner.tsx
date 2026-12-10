"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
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
import { listeningQuestionTypeLabels } from "@/constants/listening";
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

type ListeningRunnerProps = {
  preview?: boolean;
  mode: "practice";
  /** Where answers are saved and submitted (the full mock posts elsewhere). */
  endpoints?: { save: string; submit: string };
  /** Where "Save & exit" leads. */
  exitHref?: string;
  /** Play the parts back to back: when one recording ends, the next part starts. */
  continuous?: boolean;
  test: {
    id: string;
    title: string;
    durationMinutes: number;
    parts: {
      id: string;
      title: string;
      instructions: string;
      order: number;
      audio: {
        title: string;
        url: string;
        start?: number;
        end?: number | null;
      } | null;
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

type AudioPlaybackState =
  | "loading"
  | "ready"
  | "playing"
  | "paused"
  | "buffering"
  | "blocked"
  | "ended"
  | "error";

export function ListeningTestRunner({
  preview = false,
  endpoints = {
    save: "/api/listening/attempts",
    submit: "/api/listening/attempts/submit",
  },
  exitHref = "/tests/listening",
  continuous = false,
  test,
  initialAttemptId,
  initialCurrentQuestionIndex,
  initialTimeRemainingSec,
  initialAnswers,
}: ListeningRunnerProps) {
  const router = useRouter();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioPartRef = useRef<number | null>(null);
  const activeAudioUrlRef = useRef<string | undefined>(undefined);
  const activeAudioIsFullTestRef = useRef(false);
  const audioPositionsRef = useRef<Record<number, number>>({});
  const pendingAudioPositionRef = useRef(0);
  const audioPlayRequestRef = useRef(0);
  const submitInFlightRef = useRef(false);
  const autoplayNextPartRef = useRef(false);
  const questionsScrollRef = useRef<HTMLDivElement>(null);
  const questionsTextRef = useRef<HTMLDivElement>(null);
  const annotationsLoaded = useRef(false);
  const saveTimer = useRef<number | null>(null);
  const [answers, setAnswers] = useState(initialAnswers);
  const [currentIndex, setCurrentIndex] = useState(initialCurrentQuestionIndex);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const secondsRemaining = useAttemptCountdown(
    initialTimeRemainingSec ?? test.durationMinutes * 60,
    !preview && !result,
  );
  const [audioStarted, setAudioStarted] = useState(false);
  const [audioCurrentTime, setAudioCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(0);
  const [audioState, setAudioState] = useState<AudioPlaybackState>("loading");
  const [audioMessage, setAudioMessage] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitDestination, setExitDestination] = useState(exitHref);
  const [exitSaving, setExitSaving] = useState(false);
  const [exitSaveFailed, setExitSaveFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [annotations, setAnnotations] = useState<
    Record<string, TextAnnotation[]>
  >({});
  const [textSize, setTextSize] = useState(16);
  const [isPending, startTransition] = useTransition();

  const questions = useMemo(
    () =>
      test.parts.flatMap((part) => {
        const partNumberMatch =
          test.parts.length === 1 ? part.title.match(/^Part\s+(\d+)\b/i) : null;
        const displayPartOrder = partNumberMatch
          ? Number(partNumberMatch[1])
          : part.order;
        return part.questions.map((question) => ({
          ...question,
          partId: part.id,
          partOrder: displayPartOrder,
          partTitle: part.title,
          instructions: part.instructions,
          audio: part.audio,
        }));
      }),
    [test.parts],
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
  const currentPartQuestions = questions.filter(
    (question) => question.partOrder === currentQuestion?.partOrder,
  );
  const answeredCount = questions.filter((question) =>
    isAnswered(answers[question.id]),
  ).length;
  const currentPartOrder = currentQuestion?.partOrder;

  useEffect(() => {
    // The questions pane scrolls on its own; a new part starts at its top.
    if (questionsScrollRef.current) questionsScrollRef.current.scrollTop = 0;
  }, [currentPartOrder]);
  const currentQuestionId = currentQuestion?.id;
  const shownQuestionId = useRef(currentQuestionId);
  useEffect(() => {
    if (shownQuestionId.current === currentQuestionId) return;
    shownQuestionId.current = currentQuestionId;
    scrollToQuestion(questionsTextRef.current, currentQuestionId);
  }, [currentQuestionId]);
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

  const annotationKey = `prepnova:listening-annotations:${test.id}:${
    autosave.attemptId ?? initialAttemptId ?? "draft"
  }`;

  useEffect(() => {
    // Highlights and notes stay in this browser tab, like Reading's.
    annotationsLoaded.current = false;
    let stored: unknown = null;
    try {
      stored = JSON.parse(
        window.sessionStorage.getItem(annotationKey) ??
          window.sessionStorage.getItem(
            `prepnova:listening-annotations:${test.id}:draft`,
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
            ? (stored as { parts?: unknown }).parts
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
        JSON.stringify({ parts: annotations }),
      );
    } catch {
      // Annotations stay usable in memory when storage is unavailable.
    }
  }, [annotationKey, annotations]);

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

  useEffect(() => {
    const audio = audioRef.current;
    const nextPart = currentQuestion?.partOrder;
    if (!audio || nextPart == null) return;

    const previousPart = activeAudioPartRef.current;
    if (previousPart != null) {
      audioPositionsRef.current[previousPart] = audio.currentTime;
    }

    const fullTestAudio =
      !currentQuestion.audio?.start && currentQuestion.audio?.end == null;
    const keepPlaying =
      previousPart != null &&
      activeAudioUrlRef.current === currentQuestion.audio?.url &&
      activeAudioIsFullTestRef.current &&
      fullTestAudio;
    activeAudioUrlRef.current = currentQuestion.audio?.url;
    activeAudioIsFullTestRef.current = fullTestAudio;
    activeAudioPartRef.current = nextPart;
    if (keepPlaying) return;

    const restoredPosition =
      audioPositionsRef.current[nextPart] ?? currentQuestion.audio?.start ?? 0;
    activeAudioPartRef.current = nextPart;
    pendingAudioPositionRef.current = restoredPosition;
    audioPlayRequestRef.current += 1;
    audio.pause();
    setAudioStarted(restoredPosition > 0);
    setAudioCurrentTime(restoredPosition);
    setAudioDuration(0);
    setAudioMessage(null);
    setAudioState(currentQuestion.audio?.url ? "loading" : "error");
    audio.load();
  }, [
    currentQuestion?.audio?.url,
    currentQuestion?.audio?.start,
    currentQuestion?.audio?.end,
    currentQuestion?.partOrder,
  ]);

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
          setError(body?.error ?? "Unable to submit listening test.");
          return;
        }

        setReviewOpen(false);
        setResult(body.result);
        router.push(
          body.result.resultUrl ?? `/tests/listening/${test.id}/result`,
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
      audioRef.current?.pause();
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

  async function toggleAudioPlayback() {
    const audio = audioRef.current;
    if (!audio || !currentQuestion?.audio) return;

    if (
      audioState === "playing" ||
      (audioState === "buffering" && !audio.paused)
    ) {
      audioPlayRequestRef.current += 1;
      audio.pause();
      setAudioState("paused");
      return;
    }

    if (audioState === "error") {
      setAudioMessage("Reload the recording before trying to play it again.");
      return;
    }

    if (audio.ended) {
      audio.currentTime = currentQuestion?.audio?.start ?? 0;
      setAudioCurrentTime(0);
    }

    const playRequest = ++audioPlayRequestRef.current;
    try {
      setAudioMessage(null);
      setAudioState(
        audio.readyState < audio.HAVE_FUTURE_DATA ? "buffering" : "ready",
      );
      await audio.play();
      if (playRequest !== audioPlayRequestRef.current) return;
      setAudioStarted(true);
      setAudioState("playing");
    } catch (playbackError) {
      if (playRequest !== audioPlayRequestRef.current) return;
      if (
        audio.paused &&
        playbackError instanceof DOMException &&
        playbackError.name === "AbortError"
      ) {
        return;
      }
      const blocked =
        playbackError instanceof DOMException &&
        playbackError.name === "NotAllowedError";
      setAudioState(blocked ? "blocked" : "error");
      setAudioMessage(
        blocked
          ? "Playback was blocked by the browser. Select Play again to continue."
          : navigator.onLine
            ? "The recording could not start. Reload it and try again."
            : "The recording cannot load while you are offline. Reconnect, then reload it.",
      );
    }
  }

  function handleAudioEnded() {
    if (continuous && currentQuestion) {
      const nextIndex = questions.findIndex(
        (question) => question.partOrder > currentQuestion.partOrder,
      );
      if (nextIndex >= 0) {
        // Like the real test: the next part follows straight on.
        autoplayNextPartRef.current = true;
        setCurrentIndex(nextIndex);
        setAudioState("ended");
        return;
      }
    }
    setAudioState("ended");
    setAudioMessage("The recording has finished. Use Replay to hear it again.");
  }

  function handleAudioTimeUpdate(value: number) {
    if (
      currentQuestion?.audio?.end != null &&
      value >= currentQuestion.audio.end
    )
      audioRef.current?.pause();
    setAudioCurrentTime(value);
    if (currentQuestion)
      audioPositionsRef.current[currentQuestion.partOrder] = value;
  }

  function handleAudioMetadata(duration: number) {
    const audio = audioRef.current;
    if (!audio) return;
    const restoredPosition = Math.min(
      pendingAudioPositionRef.current,
      Math.max(duration - 0.1, 0),
    );
    if (restoredPosition > 0) audio.currentTime = restoredPosition;
    if (currentQuestion) {
      audioPositionsRef.current[currentQuestion.partOrder] = restoredPosition;
    }
    setAudioCurrentTime(restoredPosition);
    setAudioDuration(duration);
    setAudioState("ready");
    if (autoplayNextPartRef.current) {
      autoplayNextPartRef.current = false;
      void audio.play().then(
        () => {
          setAudioStarted(true);
          setAudioState("playing");
        },
        () => setAudioState("blocked"),
      );
    }
    setAudioMessage(
      restoredPosition > 0
        ? `Restored this part at ${formatTime(Math.floor(restoredPosition))}.`
        : null,
    );
  }

  function seekAudio(value: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(value)) return;
    const nextTime = Math.min(
      Math.max(value, currentQuestion?.audio?.start ?? 0),
      currentQuestion?.audio?.end ?? audioDuration ?? 0,
    );
    audio.currentTime = nextTime;
    setAudioCurrentTime(nextTime);
    if (currentQuestion)
      audioPositionsRef.current[currentQuestion.partOrder] = nextTime;
  }

  async function replayAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = currentQuestion?.audio?.start ?? 0;
    setAudioCurrentTime(0);
    if (currentQuestion)
      audioPositionsRef.current[currentQuestion.partOrder] = 0;
    const playRequest = ++audioPlayRequestRef.current;
    try {
      await audio.play();
      if (playRequest !== audioPlayRequestRef.current) return;
      setAudioStarted(true);
      setAudioState("playing");
      setAudioMessage(null);
    } catch {
      if (playRequest !== audioPlayRequestRef.current) return;
      setAudioState("blocked");
      setAudioMessage("Playback was blocked. Select Play to try again.");
    }
  }

  function reloadAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    pendingAudioPositionRef.current = audio.currentTime || audioCurrentTime;
    audioPlayRequestRef.current += 1;
    audio.pause();
    setAudioState("loading");
    setAudioMessage(
      "Reloading the recording. Your playback position is preserved.",
    );
    audio.load();
  }

  if (!currentQuestion) {
    return (
      <section className="mx-auto grid max-w-xl justify-items-center gap-3 px-6 py-16 text-center">
        <PrepNovaStateIllustration name="empty-tests" className="h-48 w-auto" />
        <h1 className="text-xl font-bold text-foreground">
          No listening questions are available
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          This published activity does not currently contain a supported
          question set.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => requestExit(exitHref)}
        >
          Return to Listening tests
        </Button>
      </section>
    );
  }

  const partFirstNumber =
    questions.findIndex(
      (question) => question.id === currentPartQuestions[0]?.id,
    ) + 1;
  const partLastNumber = partFirstNumber + currentPartQuestions.length - 1;
  const partOrders = [
    ...new Set(questions.map((question) => question.partOrder)),
  ];
  const navParts: CdNavPart[] = partOrders.map((order) => ({
    key: String(order),
    label: `Part ${order}`,
    questions: questions.flatMap((question, index) =>
      question.partOrder === order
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
  const currentPartGroups =
    test.parts.find((part) => part.id === currentQuestion.partId)?.groups ?? [];

  return (
    <CdExamScreen inline={preview}>
      <CdExamHeader
        skill="Listening"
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
        textSize={textSize}
        onTextSize={setTextSize}
        onExit={() => requestExit(exitHref)}
      />

      <CdPartBanner part={`Part ${currentQuestion.partOrder}`}>
        Listen and answer questions {partFirstNumber}–{partLastNumber}.
      </CdPartBanner>

      <div className="shrink-0 px-4 pt-2 sm:px-6">
        <ListeningAudioCard
          partOrder={currentQuestion.partOrder}
          audioTitle={currentQuestion.audio?.title}
          audioUrl={currentQuestion.audio?.url}
          audioRef={audioRef}
          started={audioStarted}
          state={audioState}
          message={audioMessage}
          currentTime={audioCurrentTime}
          duration={audioDuration}
          onTogglePlayback={() => void toggleAudioPlayback()}
          onReplay={() => void replayAudio()}
          onSeek={seekAudio}
          onReload={reloadAudio}
          onTimeUpdate={handleAudioTimeUpdate}
          onDuration={handleAudioMetadata}
          onStateChange={setAudioState}
          onMessage={setAudioMessage}
          onEnded={handleAudioEnded}
        />
      </div>

      <main className="flex min-h-0 flex-1 flex-col px-4 py-3 sm:px-6">
        <section className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <div
            ref={questionsScrollRef}
            className="exam-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain pb-6"
          >
            <div
              ref={questionsTextRef}
              className="mx-auto max-w-5xl"
              style={{ zoom: textSize / 16 }}
              aria-description="Select text and right-click to highlight it or add a note."
            >
              <h2 className="px-3 pb-1 pt-1 text-base font-bold">
                Questions {partFirstNumber}–{partLastNumber}
              </h2>
              {currentQuestion.instructions.trim() &&
              !currentPartGroups.length ? (
                <div className="mx-3 mt-1 px-1 text-sm italic leading-6">
                  {currentQuestion.instructions}
                </div>
              ) : null}
              <fieldset
                disabled={secondsRemaining === 0 || isPending}
                className="border-0 p-0"
              >
                <legend className="sr-only">
                  Part {currentQuestion.partOrder} answer controls
                </legend>
                {currentPartGroups.length ? (
                  <div className="space-y-4 p-3">
                    {currentPartGroups.map((group) => (
                      <GroupRenderer
                        key={group.id}
                        group={group}
                        questions={currentPartQuestions.map((q) => ({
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
                        currentId={currentQuestion.id}
                        onChange={(id, value) => setAnswer(id, value, null)}
                        onFocus={(id) =>
                          setCurrentIndex(
                            questions.findIndex((q) => q.id === id),
                          )
                        }
                      />
                    ))}
                  </div>
                ) : (
                  <ListeningQuestionGroup
                    questions={currentPartQuestions}
                    allQuestions={questions}
                    answers={answers}
                    currentIndex={safeCurrentIndex}
                    onAnswer={setAnswer}
                    onJump={setCurrentIndex}
                  />
                )}
              </fieldset>
            </div>
          </div>
          <AnnotationLayer
            layerId={`listening-part-${currentQuestion.partOrder}`}
            containerRef={questionsTextRef}
            items={annotations[currentQuestion.partOrder] ?? []}
            onChange={(next) =>
              setAnnotations((current) => ({
                ...current,
                [currentQuestion.partOrder]: next,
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

function ListeningAudioCard({
  partOrder,
  audioTitle,
  audioUrl,
  audioRef,
  started,
  state,
  message,
  currentTime,
  duration,
  onTogglePlayback,
  onReplay,
  onSeek,
  onReload,
  onTimeUpdate,
  onDuration,
  onStateChange,
  onMessage,
  onEnded,
}: {
  partOrder: number;
  audioTitle?: string;
  audioUrl?: string;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  started: boolean;
  state: AudioPlaybackState;
  message: string | null;
  currentTime: number;
  duration: number;
  onTogglePlayback: () => void;
  onReplay: () => void;
  onSeek: (value: number) => void;
  onReload: () => void;
  onTimeUpdate: (value: number) => void;
  onDuration: (value: number) => void;
  onStateChange: (state: AudioPlaybackState) => void;
  onMessage: (message: string | null) => void;
  onEnded: () => void;
}) {
  const playbackActive =
    state === "playing" || (state === "buffering" && started);
  const controlsReady = Boolean(audioUrl) && state !== "error";
  const showStatus =
    Boolean(message) ||
    state === "error" ||
    state === "blocked" ||
    state === "buffering";

  return (
    <section
      className="grid gap-2 border border-[color:var(--cd-line)] bg-[var(--cd-bg)] px-3 py-2"
      aria-labelledby="listening-audio-title"
    >
      <audio
        ref={audioRef}
        src={audioUrl}
        aria-label={
          audioTitle ? `${audioTitle} recording` : `Part ${partOrder} recording`
        }
        preload="metadata"
        onLoadedMetadata={(event) =>
          onDuration(event.currentTarget.duration || 0)
        }
        onTimeUpdate={(event) => onTimeUpdate(event.currentTarget.currentTime)}
        onLoadStart={() => onStateChange("loading")}
        onCanPlay={(event) =>
          onStateChange(
            event.currentTarget.paused
              ? started
                ? "paused"
                : "ready"
              : "playing",
          )
        }
        onPlaying={() => onStateChange("playing")}
        onPause={(event) => {
          if (
            !event.currentTarget.ended &&
            state !== "loading" &&
            state !== "error"
          ) {
            onStateChange("paused");
          }
        }}
        onWaiting={() => onStateChange("buffering")}
        onStalled={() => {
          onStateChange("buffering");
          onMessage(
            "The recording is buffering. Wait briefly, or reload it without losing your position.",
          );
        }}
        onError={(event) => {
          onStateChange("error");
          onMessage(getAudioErrorMessage(event.currentTarget.error));
        }}
        onEnded={onEnded}
      />

      <h2 id="listening-audio-title" className="sr-only">
        {audioTitle &&
        new RegExp(`^Part\\s+${partOrder}\\b`, "i").test(audioTitle)
          ? audioTitle
          : `Part ${partOrder} recording`}
      </h2>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          className="h-10 min-h-10 shrink-0 gap-2 rounded-none bg-[var(--cd-ink)] px-4 text-[color:var(--cd-on-ink)] hover:bg-[var(--cd-ink-hover)]"
          onClick={onTogglePlayback}
          disabled={!controlsReady && !playbackActive}
        >
          {playbackActive ? (
            <PrepNovaIcon name="pause" className="h-4 w-4" />
          ) : (
            <PrepNovaIcon name="play" className="h-4 w-4" />
          )}
          {playbackActive
            ? "Pause"
            : started
              ? "Resume"
              : `Play Part ${partOrder}`}
        </Button>
        <input
          type="range"
          min={0}
          max={Math.max(duration, 0)}
          step={1}
          value={Math.min(currentTime, duration || 0)}
          disabled={!controlsReady || !duration}
          onChange={(event) => onSeek(Number(event.target.value))}
          aria-label="Playback position"
          aria-valuetext={`${formatTime(Math.floor(currentTime))} of ${formatTime(Math.floor(duration))}`}
          className="h-10 min-w-40 flex-1 accent-[var(--cd-ink)] disabled:cursor-not-allowed disabled:opacity-50"
        />
        <span className="shrink-0 text-sm font-semibold tabular-nums text-muted-foreground">
          {formatTime(Math.floor(currentTime))} /{" "}
          {duration ? formatTime(Math.floor(duration)) : "--:--"}
        </span>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          onClick={onReplay}
          disabled={!controlsReady}
          aria-label="Replay from the start"
          title="Replay from the start"
        >
          <PrepNovaIcon name="retry" className="h-4 w-4" />
        </Button>
      </div>

      {showStatus ? (
        <div
          role={state === "error" ? "alert" : "status"}
          aria-live={state === "error" ? "assertive" : "polite"}
          className={`flex flex-wrap items-center justify-between gap-2 rounded-md px-3 py-2 text-xs leading-5 ${
            state === "error"
              ? "bg-destructive/5 text-destructive"
              : "bg-primary-subtle text-foreground"
          }`}
        >
          <span>
            <span className="font-semibold">{getAudioStateLabel(state)}.</span>{" "}
            {message ?? getDefaultAudioStateMessage(state)}
          </span>
          {state === "error" || state === "buffering" ? (
            <button
              type="button"
              onClick={onReload}
              className="min-h-8 rounded-md px-2.5 text-xs font-bold underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Reload audio
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function ListeningQuestionGroup({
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
  allQuestions: { id: string; partOrder: number }[];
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
    <div className="grid gap-5 p-5">
      {Object.entries(groupedByType).map(([type, typeQuestions]) => (
        <div key={type} className="grid gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">
              Questions {getQuestionNumber(allQuestions, typeQuestions[0].id)}-
              {getQuestionNumber(
                allQuestions,
                typeQuestions[typeQuestions.length - 1].id,
              )}
            </p>
            <p className="text-sm text-muted-foreground">
              {getGroupInstruction(type)}
            </p>
          </div>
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
        <table className="w-full min-w-[520px] text-sm">
          <thead className="bg-muted text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Prompt</th>
              <th className="px-3 py-2 font-medium">Answer</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {questions.map((question) => (
              <tr key={question.id}>
                <td className="px-3 py-2">
                  {renderPromptText(question.prompt)}
                </td>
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
          Its required visual source is missing, so it cannot be completed or
          scored reliably.
        </p>
        <p className="font-medium">
          Use “Exit test” above to save and return to Listening tests.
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

  if (question.options.length) {
    return (
      <div
        role="group"
        aria-label={`Question ${questionNumber}: ${question.prompt}`}
        className={`grid gap-2 rounded-md border p-3 ${current ? "border-primary" : "border-border"}`}
      >
        <p className="text-sm font-medium text-foreground">
          {questionNumber}. {question.prompt}
        </p>
        {question.options.map((option) => {
          const selected = answer.selectedOptionId === option.id;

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
                  onAnswer(question.id, option.text, option.id);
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
      className={`grid gap-2 rounded-md border p-3 text-sm font-medium text-foreground md:grid-cols-[1fr_220px] md:items-center ${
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

function isAnswered(
  answer:
    { value?: string | null; selectedOptionId?: string | null } | undefined,
) {
  return Boolean(answer?.selectedOptionId || answer?.value?.trim());
}

function getInputPlaceholder(questionType: string) {
  if (questionType.includes("LABELLING")) return "Enter the label";
  if (questionType.includes("COMPLETION")) return "Complete the gap";
  return "Type your answer";
}

function getQuestionNumber(questions: { id: string }[], questionId: string) {
  return questions.findIndex((question) => question.id === questionId) + 1;
}

function getGroupInstruction(questionType: string) {
  if (questionType === "MULTIPLE_CHOICE") return "Choose the correct answer.";
  if (questionType === "MATCHING")
    return "Complete the matching task using the information you hear.";
  if (questionType === "TABLE_COMPLETION") {
    return "Complete the table. Write no more than two words and/or a number for each answer.";
  }
  if (questionType.includes("LABELLING"))
    return "Label the diagram, map, or plan using the recording.";
  if (questionType.includes("COMPLETION")) {
    return "Complete the notes. Write no more than two words and/or a number for each answer.";
  }
  return listeningQuestionTypeLabels[questionType] ?? "Answer the questions.";
}

function renderPromptText(prompt: string) {
  return prompt.replace(/_+/g, "_____");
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

function getAudioErrorMessage(mediaError: MediaError | null) {
  if (!mediaError) {
    return navigator.onLine
      ? "The browser could not load this recording. Select Reload audio to try again."
      : "The recording cannot load while you are offline. Reconnect, then reload it.";
  }

  switch (mediaError.code) {
    case 1:
      return "Recording loading was interrupted. Select Reload audio to try again.";
    case 2:
      return navigator.onLine
        ? "A network error interrupted the recording. Check the connection, then reload it."
        : "The recording cannot load while you are offline. Reconnect, then reload it.";
    case 3:
      return "The browser could not decode this recording. Try another supported browser or device.";
    case 4:
      return "This recording source or format is unavailable. Return to the test list and choose another activity.";
    default:
      return "The recording could not load. Select Reload audio to try again.";
  }
}

function getAudioStateLabel(state: AudioPlaybackState) {
  const labels: Record<AudioPlaybackState, string> = {
    loading: "Loading",
    ready: "Ready",
    playing: "Playing",
    paused: "Paused",
    buffering: "Buffering",
    blocked: "Playback blocked",
    ended: "Finished",
    error: "Audio unavailable",
  };
  return labels[state];
}

function getDefaultAudioStateMessage(state: AudioPlaybackState) {
  const messages: Record<AudioPlaybackState, string> = {
    loading: "Loading the current part.",
    ready: "The recording is loaded and ready for Practice.",
    playing: "The recording is playing.",
    paused: "Your playback position is preserved.",
    buffering: "Playback is waiting for more audio data.",
    blocked: "Select Play again so the browser can respond to your action.",
    ended: "You can replay this Practice recording or review any part.",
    error:
      "Use Reload audio, or return to the test list if the source remains unavailable.",
  };
  return messages[state];
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}
