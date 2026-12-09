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
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";
import { SubmissionReviewDialog } from "@/components/tests/submission-review-dialog";
import { listeningQuestionTypeLabels } from "@/constants/listening";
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

type ListeningRunnerProps = {
  preview?: boolean;
  mode: "practice";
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

type AudioPreflightState = "unchecked" | "checking" | "ready" | "error";

export function ListeningTestRunner({
  mode,
  preview = false,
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
  const [preflightState, setPreflightState] =
    useState<AudioPreflightState>("unchecked");
  const [deviceMessage, setDeviceMessage] = useState(
    "Audio output has not been checked on this device.",
  );
  const [testTonePlayed, setTestTonePlayed] = useState(false);
  const [audioOutputConfirmed, setAudioOutputConfirmed] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitDestination, setExitDestination] = useState("/tests/listening");
  const [exitSaving, setExitSaving] = useState(false);
  const [exitSaveFailed, setExitSaveFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const questions = useMemo(
    () =>
      test.parts.flatMap((part) => {
        const partNumberMatch =
          test.parts.length === 1
            ? part.title.match(/^Part\s+(\d+)\b/i)
            : null;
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
  const markedCount = questions.filter(
    (question) => answers[question.id]?.markedForReview,
  ).length;
  const progress = questions.length
    ? (answeredCount / questions.length) * 100
    : 0;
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
    endpoint: "/api/listening/attempts",
    initialAttemptId,
    enabled: !preview && Boolean(questions.length) && !result,
    payload: {
      testId: test.id,
      currentQuestionIndex: safeCurrentIndex,
      timeRemainingSec: secondsRemaining,
      answers: serializedAnswers,
    },
  });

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
    setPreflightState("unchecked");
    setAudioState(currentQuestion.audio?.url ? "loading" : "error");
    audio.load();
  }, [
    currentQuestion?.audio?.url,
    currentQuestion?.audio?.start,
    currentQuestion?.audio?.end,
    currentQuestion?.partOrder,
  ]);

  useEffect(() => {
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;

    function handleDeviceChange() {
      setAudioOutputConfirmed(false);
      setTestTonePlayed(false);
      setPreflightState("unchecked");
      setDeviceMessage(
        "Your audio devices changed. Run the audio check again before continuing.",
      );
    }

    mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () =>
      mediaDevices.removeEventListener("devicechange", handleDeviceChange);
  }, []);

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
          "/api/listening/attempts/submit",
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

    if (!audioOutputConfirmed || preflightState !== "ready") {
      setAudioMessage(
        "Complete the audio check and confirm the test tone before playing.",
      );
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
    setAudioState("ended");
    setAudioMessage(
      "This practice recording has finished. You can replay it or review any part.",
    );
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
    if (!audio || !audioOutputConfirmed || preflightState !== "ready") return;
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
      setAudioMessage("Replaying from the beginning in Practice mode.");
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

  async function runAudioPreflight() {
    const audio = audioRef.current;
    if (!audio || !currentQuestion?.audio?.url) {
      setPreflightState("error");
      setDeviceMessage("This part does not have a usable recording.");
      return;
    }

    setPreflightState("checking");
    setAudioMessage(null);
    pendingAudioPositionRef.current = audio.currentTime || audioCurrentTime;

    try {
      try {
        const devices = navigator.mediaDevices?.enumerateDevices
          ? await navigator.mediaDevices.enumerateDevices()
          : [];
        const outputCount = devices.filter(
          (device) => device.kind === "audiooutput",
        ).length;
        setDeviceMessage(
          outputCount
            ? `${outputCount} audio output ${outputCount === 1 ? "option" : "options"} reported by this browser. Use the test tone to confirm the active one.`
            : "This browser does not expose audio-output details. Use the test tone to confirm your speakers or headphones.",
        );
      } catch {
        setDeviceMessage(
          "The browser did not share audio-output details. Use the test tone to confirm your speakers or headphones.",
        );
      }

      await waitForAudioMetadata(audio);
      setPreflightState("ready");
      setAudioState("ready");
    } catch (preflightError) {
      setPreflightState("error");
      setAudioState("error");
      setAudioMessage(
        preflightError instanceof Error
          ? preflightError.message
          : "The recording could not be checked.",
      );
    }
  }

  async function playTestTone() {
    let context: AudioContext | null = null;
    try {
      context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 440;
      gain.gain.value = 0.08;
      oscillator.connect(gain);
      gain.connect(context.destination);
      await context.resume();
      const ended = new Promise<void>((resolve) => {
        oscillator.onended = () => resolve();
      });
      oscillator.start();
      oscillator.stop(context.currentTime + 0.35);
      await ended;
      setTestTonePlayed(true);
      setAudioOutputConfirmed(false);
      setDeviceMessage(
        "Test tone played. Confirm below only if you heard it clearly.",
      );
    } catch {
      setTestTonePlayed(false);
      setAudioOutputConfirmed(false);
      setDeviceMessage(
        "The browser could not play the test tone. Check site audio permissions and your output device.",
      );
    } finally {
      if (context && context.state !== "closed") {
        await context.close().catch(() => undefined);
      }
    }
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
          onClick={() => requestExit("/tests/listening")}
        >
          Return to Listening tests
        </Button>
      </section>
    );
  }

  return (
    <div className="min-h-[calc(100svh-4rem)] w-full pb-20 text-foreground xl:pb-0">
      <header className="sticky top-0 z-40 border-b border-border/70 bg-white/92 shadow-[0_8px_24px_rgba(15,35,70,0.06)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-6xl gap-2 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-primary">
                {mode === "practice" ? "Practice" : mode}
              </span>
              <h1 className="min-w-0 truncate text-base font-semibold">
                {test.title}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span
                role="timer"
                aria-label={`${formatTime(secondsRemaining)} remaining`}
                className="inline-flex items-center gap-1 font-medium text-foreground"
              >
                <PrepNovaIcon name="timer" className="h-4 w-4 text-primary" />
                {formatTime(secondsRemaining)}
              </span>
              <span>
                Question {safeCurrentIndex + 1} of {questions.length}
              </span>
              <span>{answeredCount} answered</span>
              <AttemptSaveStatus
                phase={autosave.phase}
                lastSavedAt={autosave.lastSavedAt}
                error={autosave.saveError}
                onRetry={() => void autosave.save({ force: true })}
              />
              <button
                type="button"
                onClick={() => requestExit("/tests/listening")}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-white px-3 text-xs font-bold text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <PrepNovaIcon
                  name="save"
                  className="h-3.5 w-3.5 text-primary"
                />
                Save &amp; exit
              </button>
            </div>
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            aria-label="Answered progress"
          >
            <div
              className="h-full rounded-full bg-primary"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-4 sm:px-6 sm:py-5">
        <div className="grid min-w-0 gap-4">
          <ListeningAudioCard
            mode={mode}
            partOrder={currentQuestion.partOrder}
            audioTitle={currentQuestion.audio?.title}
            audioUrl={currentQuestion.audio?.url}
            audioRef={audioRef}
            started={audioStarted}
            state={audioState}
            message={audioMessage}
            preflightState={preflightState}
            deviceMessage={deviceMessage}
            testTonePlayed={testTonePlayed}
            outputConfirmed={audioOutputConfirmed}
            currentTime={audioCurrentTime}
            duration={audioDuration}
            onRunPreflight={() => void runAudioPreflight()}
            onPlayTestTone={() => void playTestTone()}
            onConfirmOutput={setAudioOutputConfirmed}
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

          <section className="overflow-hidden rounded-[18px] border border-border bg-white shadow-card">
            <div className="flex flex-wrap items-center gap-3 border-b border-border bg-white px-5 py-3">
              <span className="rounded-full bg-listening-subtle px-3 py-1 text-xs font-bold text-listening-strong">
                Part {currentQuestion.partOrder}
              </span>
              <p className="text-sm font-semibold text-foreground">
                Answer the questions below
              </p>
            </div>
            <div className="border-b border-border bg-primary-subtle/55 px-5 py-3 text-sm leading-6 text-foreground">
              {currentQuestion.instructions}
            </div>
            <fieldset
              disabled={secondsRemaining === 0 || isPending}
              className="border-0 p-0"
            >
              <legend className="sr-only">
                Part {currentQuestion.partOrder} answer controls
              </legend>
              {test.parts.find((part) => part.id === currentQuestion.partId)
                ?.groups?.length ? (
                <div className="space-y-4 p-3">
                  {(
                    test.parts.find(
                      (part) => part.id === currentQuestion.partId,
                    )?.groups ?? []
                  ).map((group) => (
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
                      onChange={(id, value) => setAnswer(id, value, null)}
                      onFocus={(id) =>
                        setCurrentIndex(questions.findIndex((q) => q.id === id))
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
          </section>
        </div>

        <details className="group rounded-[16px] border border-border bg-white shadow-card">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Question overview
            <span className="font-normal text-muted-foreground">
              {answeredCount}/{questions.length} answered · {markedCount} marked
            </span>
          </summary>
          <div className="border-t border-border p-4">
            <QuestionNavigator
              questions={questions}
              answers={answers}
              currentIndex={safeCurrentIndex}
              onJump={setCurrentIndex}
            />
          </div>
        </details>
      </main>

      {error ? (
        <div className="mx-auto max-w-7xl px-4 pb-3 sm:px-6 lg:px-8">
          <div
            role="alert"
            className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error}
          </div>
        </div>
      ) : null}

      <footer className="sticky bottom-0 z-40 border-t border-border bg-white/95 shadow-[0_-8px_24px_rgba(16,24,40,0.06)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-7xl gap-2 px-4 py-3 sm:grid-cols-[auto_1fr_auto_auto] sm:px-6 lg:px-8">
          <Button
            type="button"
            variant="outline"
            disabled={safeCurrentIndex === 0}
            onClick={() => setCurrentIndex((index) => Math.max(index - 1, 0))}
          >
            <PrepNovaIcon name="chevron-right" className="h-4 w-4 rotate-180" />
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

function ListeningAudioCard({
  mode,
  partOrder,
  audioTitle,
  audioUrl,
  audioRef,
  started,
  state,
  message,
  preflightState,
  deviceMessage,
  testTonePlayed,
  outputConfirmed,
  currentTime,
  duration,
  onRunPreflight,
  onPlayTestTone,
  onConfirmOutput,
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
  mode: "practice";
  partOrder: number;
  audioTitle?: string;
  audioUrl?: string;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  started: boolean;
  state: AudioPlaybackState;
  message: string | null;
  preflightState: AudioPreflightState;
  deviceMessage: string;
  testTonePlayed: boolean;
  outputConfirmed: boolean;
  currentTime: number;
  duration: number;
  onRunPreflight: () => void;
  onPlayTestTone: () => void;
  onConfirmOutput: (confirmed: boolean) => void;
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
  const controlsReady =
    Boolean(audioUrl) &&
    preflightState === "ready" &&
    outputConfirmed &&
    state !== "loading" &&
    state !== "error";

  return (
    <section
      className="grid gap-3 rounded-[18px] border border-listening/20 bg-white p-4 shadow-card sm:p-5"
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

      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="listening-audio-title"
              className="text-base font-bold text-foreground"
            >
              Audio player
            </h2>
            <span className="rounded-full bg-listening-subtle px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-listening-strong">
              {mode === "practice" ? "Practice audio" : mode}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            {audioTitle && new RegExp(`^Part\\s+${partOrder}\\b`, "i").test(audioTitle)
              ? audioTitle
              : `Part ${partOrder}${audioTitle ? ` - ${audioTitle}` : ""}`}
          </p>
        </div>
        <p className="text-xs font-medium text-muted-foreground">
          Pause, seek and replay are available
        </p>
      </div>

      <div className="grid gap-3">
        {preflightState !== "ready" || !outputConfirmed ? (
          <div className="grid gap-3 rounded-[14px] border border-border bg-muted/35 p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="flex items-start gap-3">
              <PrepNovaIcon
                name="headphones"
                className="mt-0.5 h-5 w-5 shrink-0 text-primary"
              />
              <div>
                <p className="text-sm font-bold text-foreground">
                  Check your audio before playing
                </p>
                <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
                  {deviceMessage}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={onRunPreflight}
                disabled={!audioUrl || preflightState === "checking"}
              >
                {preflightState === "checking" ? (
                  <PrepNovaIcon
                    name="refresh"
                    className="h-4 w-4 animate-spin"
                  />
                ) : (
                  <PrepNovaIcon name="devices" className="h-4 w-4" />
                )}
                {preflightState === "checking"
                  ? "Checking..."
                  : "Check audio setup"}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={onPlayTestTone}
              >
                <PrepNovaIcon name="volume" className="h-4 w-4" />
                Play test tone
              </Button>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border border-border bg-white px-3 py-2 text-sm text-foreground sm:col-span-2">
              <input
                type="checkbox"
                checked={outputConfirmed}
                disabled={!testTonePlayed}
                onChange={(event) => onConfirmOutput(event.target.checked)}
              />
              I heard the test tone clearly
            </label>
            {preflightState === "error" ? (
              <p
                role="alert"
                className="text-sm leading-6 text-destructive sm:col-span-2"
              >
                The audio check did not finish. Check your connection and output
                device, then retry.
              </p>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-listening/20 bg-listening-subtle/45 px-3 py-2.5">
            <span className="inline-flex items-center gap-2 text-xs font-semibold text-foreground">
              <PrepNovaIcon name="check" className="h-4 w-4 text-listening-strong" />
              Audio setup confirmed
            </span>
            <button
              type="button"
              onClick={onRunPreflight}
              className="min-h-9 rounded-lg px-3 text-xs font-bold text-listening-strong hover:bg-white/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Check again
            </button>
          </div>
        )}

        <div className="grid gap-3 rounded-[14px] border border-border p-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              className="min-h-11"
              onClick={onTogglePlayback}
              disabled={!controlsReady && !playbackActive}
            >
              {playbackActive ? (
                <PrepNovaIcon name="pause" className="h-4 w-4" />
              ) : (
                <PrepNovaIcon name="play" className="h-4 w-4" />
              )}
              {playbackActive ? "Pause" : started ? "Resume" : "Play"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onReplay}
              disabled={!controlsReady}
            >
              <PrepNovaIcon name="retry" className="h-4 w-4" />
              Replay
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={onReload}
              disabled={!audioUrl || state === "loading"}
            >
              <PrepNovaIcon name="refresh" className="h-4 w-4" />
              Reload audio
            </Button>
          </div>

          <label className="grid gap-2 text-sm font-medium text-foreground">
            <span className="flex items-center justify-between gap-3">
              <span>Playback position</span>
              <span className="font-normal tabular-nums text-muted-foreground">
                {formatTime(Math.floor(currentTime))} /{" "}
                {duration ? formatTime(Math.floor(duration)) : "00:00"}
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(duration, 0)}
              step={1}
              value={Math.min(currentTime, duration || 0)}
              disabled={!controlsReady || !duration}
              onChange={(event) => onSeek(Number(event.target.value))}
              aria-valuetext={`${formatTime(Math.floor(currentTime))} of ${formatTime(Math.floor(duration))}`}
              className="h-11 w-full accent-primary disabled:cursor-not-allowed disabled:opacity-50"
            />
          </label>

          <div
            role={state === "error" ? "alert" : "status"}
            aria-live={state === "error" ? "assertive" : "polite"}
            className={`rounded-md px-3 py-2 text-xs leading-5 sm:col-span-2 ${
              state === "error"
                ? "bg-destructive/5 text-destructive"
                : "bg-primary-subtle text-foreground"
            }`}
          >
            <span className="font-semibold">{getAudioStateLabel(state)}.</span>{" "}
            {message ?? getDefaultAudioStateMessage(state)}
          </div>
        </div>
      </div>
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
        className="grid gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"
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

function QuestionNavigator({
  questions,
  answers,
  currentIndex,
  onJump,
}: {
  questions: { id: string; partOrder: number }[];
  answers: Record<
    string,
    { value: string; selectedOptionId: string | null; markedForReview: boolean }
  >;
  currentIndex: number;
  onJump: (index: number) => void;
}) {
  const grouped = questions.reduce<Record<number, typeof questions>>(
    (acc, question) => {
      acc[question.partOrder] = [...(acc[question.partOrder] ?? []), question];
      return acc;
    },
    {},
  );

  return (
    <aside className="h-fit bg-white">
      <div className="mb-4">
        <p className="font-semibold text-foreground">Question Navigator</p>
        <p className="text-sm text-muted-foreground">
          Jump, review, and track status.
        </p>
      </div>
      <div className="grid gap-4">
        {Object.entries(grouped).map(([part, partQuestions]) => (
          <div key={part} className="grid gap-2">
            <p className="text-xs font-semibold uppercase tracking-normal text-muted-foreground">
              Part {part}
            </p>
            <div className="grid grid-cols-5 gap-2">
              {partQuestions.map((question) => {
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
                      "relative h-9 rounded-md border text-sm font-medium transition",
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
                        className="absolute -right-1 -top-1 h-3.5 w-3.5 rounded-full bg-white text-primary"
                      />
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 grid gap-2 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-primary" /> Current
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm bg-secondary" /> Answered
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-sm border border-primary ring-2 ring-primary/30" />{" "}
          Marked
        </span>
      </div>
    </aside>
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

function waitForAudioMetadata(audio: HTMLAudioElement, timeoutMs = 12_000) {
  if (
    audio.readyState >= audio.HAVE_METADATA &&
    Number.isFinite(audio.duration) &&
    audio.duration > 0
  ) {
    return Promise.resolve();
  }

  return new Promise<void>((resolve, reject) => {
    let timeoutId = 0;

    function cleanup() {
      window.clearTimeout(timeoutId);
      audio.removeEventListener("loadedmetadata", handleLoadedMetadata);
      audio.removeEventListener("error", handleError);
    }

    function handleLoadedMetadata() {
      cleanup();
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
        reject(
          new Error(
            "The recording loaded without a valid duration. Try reloading it.",
          ),
        );
        return;
      }
      resolve();
    }

    function handleError() {
      cleanup();
      reject(new Error(getAudioErrorMessage(audio.error)));
    }

    audio.addEventListener("loadedmetadata", handleLoadedMetadata);
    audio.addEventListener("error", handleError);
    timeoutId = window.setTimeout(() => {
      cleanup();
      reject(
        new Error(
          navigator.onLine
            ? "The recording took too long to load. Check the connection, then retry."
            : "The recording cannot load while you are offline. Reconnect, then retry.",
        ),
      );
    }, timeoutMs);
    audio.load();
  });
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
