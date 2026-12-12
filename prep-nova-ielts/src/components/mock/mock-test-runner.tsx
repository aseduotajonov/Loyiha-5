"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import {
  Bookmark,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Headphones,
  Loader2,
  Mic,
  Save,
  Send,
  Square,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AttemptSaveStatus } from "@/components/tests/attempt-save-status";
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";
import { SubmissionReviewDialog } from "@/components/tests/submission-review-dialog";
import { AttemptRequestTimeoutError, fetchAttemptRequest } from "@/hooks/attempt-request";
import { useAttemptAutosave } from "@/hooks/use-attempt-autosave";
import { useAttemptCountdown } from "@/hooks/use-attempt-countdown";
import { isUnsupportedRichMediaQuestionType } from "@/lib/question-capabilities";

type MockRunnerProps = {
  mode: "full" | "diagnostic";
  resultBaseUrl: string;
  test: {
    id: string;
    title: string;
    description: string | null;
    durationMinutes: number;
    sections: MockSection[];
  };
  initialAttempt: {
    id: string | null;
    currentSectionIndex: number;
    timeRemainingSec: number | null;
    answers: Record<
      string,
      { value: string; selectedOptionId: string | null; markedForReview: boolean }
    >;
    writing: { taskId: string; content: string; timeSpentSec: number | null } | null;
    speaking: {
      questionId: string;
      transcript: string;
      audioUrl: string | null;
      durationSec: number | null;
      preparationSec: number | null;
    } | null;
  };
};

type MockSection = {
  id: string;
  title: string;
  skill: "LISTENING" | "READING" | "WRITING" | "SPEAKING";
  order: number;
  durationMinutes: number | null;
  instructions: string;
  audio: { title: string; url: string } | null;
  passages: { id: string; title: string; content: string; order: number }[];
  questions: {
    id: string;
    prompt: string;
    questionType: string;
    order: number;
    options: { id: string; text: string; order: number }[];
  }[];
  writingTasks: {
    id: string;
    title: string;
    prompt: string;
    imageUrl: string | null;
    wordMin: number | null;
    modelAnswer: string | null;
  }[];
  speakingQuestions: {
    id: string;
    title: string;
    prompt: string;
    cuePoints: string[];
    preparationSeconds: number | null;
    answerSeconds: number | null;
  }[];
};

const skillIcons = {
  LISTENING: Headphones,
  READING: BookOpenCheck,
  WRITING: FileText,
  SPEAKING: Mic,
};

export function MockTestRunner({ mode, resultBaseUrl, test, initialAttempt }: MockRunnerProps) {
  const router = useRouter();
  const [currentSectionIndex, setCurrentSectionIndex] = useState(
    initialAttempt.currentSectionIndex,
  );
  const [answers, setAnswers] = useState(initialAttempt.answers);
  const initialWriting = initialAttempt.writing ?? {
    taskId: firstWritingTaskId(test.sections),
    content: "",
    timeSpentSec: null,
  };
  const initialSpeaking = initialAttempt.speaking ?? {
    questionId: firstSpeakingQuestionId(test.sections),
    transcript: "",
    audioUrl: null,
    durationSec: null,
    preparationSec: null,
  };
  const [writing, setWriting] = useState(initialWriting);
  const [speaking, setSpeaking] = useState(initialSpeaking);
  const [submitted, setSubmitted] = useState(false);
  const secondsRemaining = useAttemptCountdown(
    initialAttempt.timeRemainingSec ?? test.durationMinutes * 60,
    !submitted,
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitDestination, setExitDestination] = useState(
    mode === "diagnostic" ? "/tests/diagnostic" : "/full-mock",
  );
  const [exitSaving, setExitSaving] = useState(false);
  const [exitSaveFailed, setExitSaveFailed] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(initialSpeaking.durationSec ?? 0);
  const [localRecordingUrl, setLocalRecordingUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingStartedAtRef = useRef<number | null>(null);
  const recordingIntervalRef = useRef<number | null>(null);
  const submitInFlightRef = useRef(false);
  const saveTimer = useRef<number | null>(null);

  const sections = test.sections;
  const safeSectionIndex = Math.min(
    Math.max(currentSectionIndex, 0),
    Math.max(sections.length - 1, 0),
  );
  const section = sections[safeSectionIndex];
  const allQuestions = useMemo(() => sections.flatMap((item) => item.questions), [sections]);
  const answeredCount = allQuestions.filter((question) => isAnswered(answers[question.id])).length;
  const markedCount = allQuestions.filter(
    (question) => answers[question.id]?.markedForReview,
  ).length;
  const progress = sections.length ? ((safeSectionIndex + 1) / sections.length) * 100 : 0;
  const wordCount = countWords(writing.content);
  const hasWritingTask = sections.some((item) => item.writingTasks.length > 0);
  const hasSpeakingQuestion = sections.some((item) => item.speakingQuestions.length > 0);
  const completionTotal =
    allQuestions.length + Number(hasWritingTask) + Number(hasSpeakingQuestion);
  const completionAnswered =
    answeredCount +
    Number(hasWritingTask && Boolean(writing.content.trim())) +
    Number(hasSpeakingQuestion && Boolean(speaking.transcript.trim()));
  const autosave = useAttemptAutosave({
    endpoint: "/api/mock/attempts",
    updateEndpoint: "/api/mock/attempts/{attemptId}",
    initialAttemptId: initialAttempt.id,
    enabled: Boolean(sections.length) && !submitted,
    payload: {
      testId: test.id,
      currentSectionIndex: safeSectionIndex,
      timeRemainingSec: secondsRemaining,
      answers,
      writing,
      speaking: {
        ...speaking,
        durationSec: isRecording ? recordingSeconds : speaking.durationSec,
      },
    },
  });

  useEffect(() => {
    if (secondsRemaining !== 0 || submitted) return;
    const submitTimer = window.setTimeout(() => {
      setReviewOpen(true);
      submitAttempt(true);
    }, 0);
    return () => window.clearTimeout(submitTimer);
    // submitAttempt intentionally uses latest state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsRemaining, submitted]);

  useEffect(() => {
    if (!sections.length || submitted) return;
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
    currentSectionIndex,
    sections.length,
    speaking,
    submitted,
    writing,
  ]);

  useEffect(() => {
    if (!sections.length || submitted || secondsRemaining <= 0) return;
    if (secondsRemaining % 15 === 0) void autosave.save({ force: true });
    // Autosave intentionally reads the latest payload through the recovery hook.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave.save, secondsRemaining, sections.length, submitted]);

  useEffect(() => {
    if (!sections.length || submitted) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }

    function saveWhenHidden() {
      if (document.hidden) void autosave.save({ force: true });
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("visibilitychange", saveWhenHidden);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("visibilitychange", saveWhenHidden);
    };
    // The autosave object is recreated, while its save callback is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autosave.save, sections.length, submitted]);

  useEffect(() => {
    return () => {
      if (recordingIntervalRef.current) window.clearInterval(recordingIntervalRef.current);
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== "inactive") {
        recorder.onstop = null;
        recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (localRecordingUrl) URL.revokeObjectURL(localRecordingUrl);
    };
  }, [localRecordingUrl]);

  function setAnswer(questionId: string, value: string, selectedOptionId: string | null = null) {
    setAnswers((current) => ({
      ...current,
      [questionId]: {
        value,
        selectedOptionId,
        markedForReview: Boolean(current[questionId]?.markedForReview),
      },
    }));
    setError(null);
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
    setError(null);
  }

  async function saveAttempt() {
    setError(null);
    const saved = await autosave.save({ force: true });
    if (!saved) {
      setError(
        autosave.saveError ??
          (navigator.onLine
            ? "Unable to save this attempt. Retry before leaving."
            : "You are offline. Your latest changes remain queued on this device."),
      );
      return null;
    }
    return autosave.getAttemptId();
  }

  function submitAttempt(force = false) {
    if (isPending || submitInFlightRef.current) return;
    if (!force) {
      setReviewOpen(true);
      return;
    }

    submitInFlightRef.current = true;
    startTransition(async () => {
      try {
        setError(null);
        if (recorderRef.current?.state === "recording") stopRecording();

        const saved = await autosave.save({ force: true });
        const activeAttemptId = autosave.getAttemptId();
        if (!saved || !activeAttemptId) {
          setReviewOpen(false);
          setError(
            navigator.onLine
              ? (autosave.saveError ??
                  "Save failed. Retry before submitting this practice session.")
              : "You are offline. Reconnect before submitting this practice session.",
          );
          return;
        }

        setMessage("Submitting and calculating your estimated band...");
        try {
          const response = await fetchAttemptRequest(
            `/api/mock/attempts/${activeAttemptId}/submit`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...buildPayload(), resultUrl: resultBaseUrl }),
            },
          );
          const body = (await response.json().catch(() => null)) as {
            resultUrl?: string;
            error?: string;
          } | null;

          if (!response.ok || !body?.resultUrl) {
            setReviewOpen(false);
            setMessage(null);
            setError(body?.error ?? "Unable to submit this practice session.");
            return;
          }

          setSubmitted(true);
          setReviewOpen(false);
          router.push(body.resultUrl);
        } catch (submitError) {
          setReviewOpen(false);
          setMessage(null);
          setError(
            submitError instanceof AttemptRequestTimeoutError
              ? "Submission took too long. Your attempt is saved; check the connection and retry."
              : navigator.onLine
                ? "A network error interrupted submission. Your saved attempt is still available."
                : "You are offline. Reconnect before submitting this practice session.",
          );
        }
      } finally {
        submitInFlightRef.current = false;
      }
    });
  }

  function buildPayload() {
    return {
      testId: test.id,
      currentSectionIndex: safeSectionIndex,
      timeRemainingSec: secondsRemaining,
      answers,
      writing,
      speaking: {
        ...speaking,
        durationSec: isRecording ? recordingSeconds : speaking.durationSec,
      },
    };
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Recording is not available in this browser. Type your transcript instead.");
      return;
    }

    setError(null);
    setMessage(null);
    recordingChunksRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      setRecordingSeconds(0);
      recordingStartedAtRef.current = Date.now();
      recorder.ondataavailable = (event) => {
        if (event.data.size) recordingChunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        if (recordingIntervalRef.current) {
          window.clearInterval(recordingIntervalRef.current);
          recordingIntervalRef.current = null;
        }
        const durationSec = recordingStartedAtRef.current
          ? Math.max(Math.round((Date.now() - recordingStartedAtRef.current) / 1_000), 1)
          : recordingSeconds;
        const recording = new Blob(recordingChunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (recording.size) setLocalRecordingUrl(URL.createObjectURL(recording));
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;
        recordingStartedAtRef.current = null;
        setIsRecording(false);
        setRecordingSeconds(durationSec);
        setSpeaking((current) => ({ ...current, durationSec }));
        setMessage(
          "Local recording ready to review. It is not uploaded; only your transcript is scored.",
        );
      };
      recorder.onerror = () => {
        setError("The local recording stopped unexpectedly. Your transcript is still available.");
      };
      recorder.start(500);
      setIsRecording(true);
      const startedAt = Date.now();
      recordingStartedAtRef.current = startedAt;
      recordingIntervalRef.current = window.setInterval(() => {
        if (recorder.state === "inactive") {
          if (recordingIntervalRef.current) {
            window.clearInterval(recordingIntervalRef.current);
            recordingIntervalRef.current = null;
          }
          return;
        }
        setRecordingSeconds(Math.round((Date.now() - startedAt) / 1000));
      }, 500);
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recorderRef.current = null;
      setIsRecording(false);
      setError("Microphone access failed or was blocked. Type your transcript instead.");
    }
  }

  function stopRecording() {
    const recorder = recorderRef.current;
    if (recorder?.state === "recording") recorder.stop();
  }

  function requestExit(destination: string) {
    if (isPending) return;
    if (isRecording) {
      setError("Stop the local recording before leaving this practice session.");
      return;
    }
    setExitDestination(destination);
    setExitSaveFailed(false);
    setExitOpen(true);
  }

  async function saveAndExit() {
    if (exitSaving) return;
    setExitSaving(true);
    const saved = await autosave.save({ force: true });
    setExitSaving(false);
    if (!saved) {
      setExitSaveFailed(true);
      return;
    }
    setExitOpen(false);
    router.push(exitDestination);
  }

  if (!section) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-10 text-sm text-muted-foreground">
        This practice session has no sections yet.
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <nav className="border-b border-border bg-surface-elevated" aria-label="Attempt controls">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2 text-xs text-muted-foreground sm:px-6 lg:px-8">
          <span>PrepNova IELTS Practice</span>
          <div className="flex gap-2">
            <button
              type="button"
              className="min-h-8 rounded-sm px-2 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              disabled={isPending}
              onClick={() =>
                requestExit(mode === "diagnostic" ? "/tests/diagnostic" : "/full-mock")
              }
            >
              Exit practice
            </button>
            <button
              type="button"
              className="min-h-8 rounded-sm px-2 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              disabled={isPending}
              onClick={() => requestExit("/dashboard")}
            >
              Dashboard
            </button>
          </div>
        </div>
      </nav>
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 shadow-sm backdrop-blur-xl">
        <div className="mx-auto grid max-w-7xl gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                PrepNova {mode === "diagnostic" ? "mini diagnostic" : "full skills practice"}
              </p>
              <h1 className="text-lg font-semibold text-foreground">{test.title}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span
                role="timer"
                aria-label={`${formatTime(secondsRemaining)} remaining`}
                className="inline-flex items-center gap-1 font-semibold text-foreground"
              >
                <Clock3 className="h-4 w-4 text-primary" aria-hidden="true" />
                {formatTime(secondsRemaining)}
              </span>
              <span>
                Section {safeSectionIndex + 1} of {sections.length}
              </span>
              <span>
                {completionAnswered}/{completionTotal} completed
              </span>
              <span>{markedCount} marked</span>
              <AttemptSaveStatus
                phase={autosave.phase}
                lastSavedAt={autosave.lastSavedAt}
                error={autosave.saveError}
                onRetry={() => void autosave.save({ force: true })}
              />
            </div>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted" aria-label="Section progress">
            <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-4 px-4 py-5 sm:px-6 lg:px-8">
        <nav className="grid gap-2 sm:grid-cols-4">
          {sections.map((item, index) => {
            const Icon = skillIcons[item.skill];
            return (
              <button
                key={item.id}
                type="button"
                disabled={isRecording || isPending}
                onClick={() => setCurrentSectionIndex(index)}
                aria-current={index === safeSectionIndex ? "step" : undefined}
                className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition ${
                  index === safeSectionIndex
                    ? "border-primary bg-primary/5 text-primary"
                    : "border-border bg-surface text-muted-foreground hover:border-primary/25"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </nav>

        <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
          <div className="border-b border-primary/15 bg-primary-subtle px-4 py-3">
            <h2 className="font-semibold text-foreground">{section.title}</h2>
            {section.instructions ? (
              <p className="mt-1 text-sm text-muted-foreground">{section.instructions}</p>
            ) : null}
          </div>

          <fieldset
            disabled={secondsRemaining === 0 || isPending}
            className="min-w-0 border-0 p-4 disabled:opacity-75"
          >
            <legend className="sr-only">{section.title} response controls</legend>
            {section.skill === "LISTENING" ? (
              <ListeningSection
                section={section}
                answers={answers}
                setAnswer={setAnswer}
                toggleReview={toggleReview}
              />
            ) : null}
            {section.skill === "READING" ? (
              <ReadingSection
                section={section}
                answers={answers}
                setAnswer={setAnswer}
                toggleReview={toggleReview}
              />
            ) : null}
            {section.skill === "WRITING" ? (
              <WritingSection
                section={section}
                writing={writing}
                setWriting={(next) => {
                  setWriting(next);
                  setError(null);
                }}
                wordCount={wordCount}
              />
            ) : null}
            {section.skill === "SPEAKING" ? (
              <SpeakingSection
                section={section}
                speaking={speaking}
                setSpeaking={(next) => {
                  setSpeaking(next);
                  setError(null);
                }}
                isRecording={isRecording}
                recordingSeconds={recordingSeconds}
                localRecordingUrl={localRecordingUrl}
                startRecording={startRecording}
                stopRecording={stopRecording}
              />
            ) : null}
          </fieldset>
        </section>

        {message ? (
          <p
            role="status"
            className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-950 dark:border-blue-400/30 dark:bg-blue-400/10 dark:text-blue-100"
          >
            {message}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200"
          >
            {error}
          </p>
        ) : null}

        <footer className="flex flex-col justify-between gap-3 rounded-md border border-border bg-surface p-4 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={safeSectionIndex === 0 || isRecording || isPending}
            onClick={() => setCurrentSectionIndex((current) => Math.max(current - 1, 0))}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            Previous
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={isRecording || autosave.phase === "saving" || isPending}
              onClick={() => void saveAttempt()}
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              Save
            </Button>
            {safeSectionIndex < sections.length - 1 && secondsRemaining > 0 ? (
              <Button
                type="button"
                disabled={isRecording || isPending}
                onClick={() =>
                  setCurrentSectionIndex((current) => Math.min(current + 1, sections.length - 1))
                }
              >
                Next
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={() => submitAttempt()}
                disabled={isRecording || isPending}
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                Submit
              </Button>
            )}
          </div>
        </footer>
        <SubmissionReviewDialog
          open={reviewOpen}
          title={mode === "diagnostic" ? "Review mini diagnostic" : "Review full skills practice"}
          answered={completionAnswered}
          total={completionTotal}
          marked={markedCount}
          submitting={isPending}
          onClose={() => setReviewOpen(false)}
          onConfirm={() => submitAttempt(true)}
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
      </main>
    </div>
  );
}

function ListeningSection({
  section,
  answers,
  setAnswer,
  toggleReview,
}: {
  section: MockSection;
  answers: MockRunnerProps["initialAttempt"]["answers"];
  setAnswer: (questionId: string, value: string, selectedOptionId?: string | null) => void;
  toggleReview: (questionId: string) => void;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);

  function reloadAudio() {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioError(null);
    audio.load();
  }

  return (
    <div className="grid gap-4">
      {section.audio?.url ? (
        <div className="rounded-md border border-border bg-surface p-4">
          <p className="font-semibold text-foreground">Audio Player</p>
          <p className="mb-3 text-sm text-muted-foreground">{section.audio.title}</p>
          <audio
            ref={audioRef}
            controls
            preload="metadata"
            src={section.audio.url}
            className="w-full"
            aria-label={`${section.audio.title} recording`}
            onCanPlay={() => setAudioError(null)}
            onError={() =>
              setAudioError(
                navigator.onLine
                  ? "The recording could not load. Retry, or return to the test list if the source remains unavailable."
                  : "The recording cannot load while you are offline. Reconnect, then retry.",
              )
            }
          />
          {audioError ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2" role="alert">
              <p className="text-sm text-red-800 dark:text-red-300">{audioError}</p>
              <Button type="button" size="sm" variant="outline" onClick={reloadAudio}>
                Retry audio
              </Button>
            </div>
          ) : null}
        </div>
      ) : (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-400/30 dark:bg-red-400/10 dark:text-red-200"
        >
          This listening section does not have a usable recording. Exit and choose another practice
          activity.
        </p>
      )}
      <QuestionList
        questions={section.questions}
        answers={answers}
        setAnswer={setAnswer}
        toggleReview={toggleReview}
      />
    </div>
  );
}

function ReadingSection({
  section,
  answers,
  setAnswer,
  toggleReview,
}: {
  section: MockSection;
  answers: MockRunnerProps["initialAttempt"]["answers"];
  setAnswer: (questionId: string, value: string, selectedOptionId?: string | null) => void;
  toggleReview: (questionId: string) => void;
}) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_1fr]">
      <article className="max-h-[68vh] overflow-y-auto rounded-md border border-border bg-surface p-4">
        {section.passages.map((passage) => (
          <div key={passage.id} className="grid gap-3">
            <h3 className="text-lg font-semibold text-foreground">{passage.title}</h3>
            <p className="whitespace-pre-line text-sm leading-7 text-foreground">
              {passage.content}
            </p>
          </div>
        ))}
      </article>
      <div className="max-h-[68vh] overflow-y-auto">
        <QuestionList
          questions={section.questions}
          answers={answers}
          setAnswer={setAnswer}
          toggleReview={toggleReview}
        />
      </div>
    </div>
  );
}

function QuestionList({
  questions,
  answers,
  setAnswer,
  toggleReview,
}: {
  questions: MockSection["questions"];
  answers: MockRunnerProps["initialAttempt"]["answers"];
  setAnswer: (questionId: string, value: string, selectedOptionId?: string | null) => void;
  toggleReview: (questionId: string) => void;
}) {
  return (
    <div className="grid gap-3">
      {questions.map((question) => {
        const answer = answers[question.id] ?? {
          value: "",
          selectedOptionId: null,
          markedForReview: false,
        };

        if (isUnsupportedRichMediaQuestionType(question.questionType)) {
          return (
            <div
              key={question.id}
              role="alert"
              className="grid gap-2 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100"
            >
              <p className="font-semibold">Question {question.order} is unavailable.</p>
              <p>
                Its required visual or structured source is missing, so it cannot be completed or
                scored reliably.
              </p>
            </div>
          );
        }

        return (
          <div
            key={question.id}
            role="group"
            aria-label={`Question ${question.order}: ${question.prompt}`}
            className="grid gap-3 rounded-md border border-border bg-surface p-4"
          >
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
              <div>
                <p className="text-sm font-semibold text-foreground">Question {question.order}</p>
                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-foreground">
                  {question.prompt}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                aria-pressed={answer.markedForReview}
                onClick={() => toggleReview(question.id)}
              >
                <Bookmark className="h-4 w-4" aria-hidden="true" />
                {answer.markedForReview ? "Marked" : "Mark"}
              </Button>
            </div>
            {question.options.length ? (
              <div
                className="grid gap-2"
                role="radiogroup"
                aria-label={`Answer choices for question ${question.order}`}
              >
                {question.options.map((option) => (
                  <label
                    key={option.id}
                    className="flex cursor-pointer gap-2 rounded-md border border-border px-3 py-2 text-sm"
                  >
                    <input
                      type="radio"
                      name={question.id}
                      checked={answer.selectedOptionId === option.id}
                      onChange={() => setAnswer(question.id, option.text, option.id)}
                    />
                    <span>{option.text}</span>
                  </label>
                ))}
              </div>
            ) : (
              <Input
                value={answer.value}
                onChange={(event) => setAnswer(question.id, event.target.value)}
                aria-label={`Answer for question ${question.order}: ${question.prompt}`}
                placeholder="Type your answer"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function WritingSection({
  section,
  writing,
  setWriting,
  wordCount,
}: {
  section: MockSection;
  writing: NonNullable<MockRunnerProps["initialAttempt"]["writing"]>;
  setWriting: (writing: NonNullable<MockRunnerProps["initialAttempt"]["writing"]>) => void;
  wordCount: number;
}) {
  const task = section.writingTasks[0];
  if (!task) return <p className="text-sm text-muted-foreground">No writing prompt is available.</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
      <aside className="grid gap-3 rounded-md border border-border bg-surface p-4">
        <h3 className="font-semibold text-foreground">{task.title}</h3>
        <p className="whitespace-pre-line text-sm leading-6 text-foreground">{task.prompt}</p>
        {task.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={task.imageUrl}
            alt={task.title}
            className="max-h-80 w-full rounded-md object-contain"
          />
        ) : null}
        <p className="text-sm text-muted-foreground">Minimum guide: {task.wordMin ?? 150} words</p>
      </aside>
      <section className="grid gap-2">
        <div className="flex justify-between text-sm text-muted-foreground">
          <span>Word count: {wordCount}</span>
          <span>Draft saved into this mock attempt</span>
        </div>
        <textarea
          value={writing.content}
          onChange={(event) =>
            setWriting({ ...writing, taskId: task.id, content: event.target.value })
          }
          aria-label={`Writing response for ${task.title}`}
          className="min-h-[56vh] rounded-md border border-border bg-surface px-4 py-3 text-sm leading-7 outline-none focus:ring-2 focus:ring-primary"
          placeholder="Write your response here..."
        />
      </section>
    </div>
  );
}

function SpeakingSection({
  section,
  speaking,
  setSpeaking,
  isRecording,
  recordingSeconds,
  localRecordingUrl,
  startRecording,
  stopRecording,
}: {
  section: MockSection;
  speaking: NonNullable<MockRunnerProps["initialAttempt"]["speaking"]>;
  setSpeaking: (speaking: NonNullable<MockRunnerProps["initialAttempt"]["speaking"]>) => void;
  isRecording: boolean;
  recordingSeconds: number;
  localRecordingUrl: string | null;
  startRecording: () => void;
  stopRecording: () => void;
}) {
  const question = section.speakingQuestions[0];
  if (!question) return <p className="text-sm text-muted-foreground">No speaking prompt is available.</p>;
  return (
    <div className="grid gap-4 lg:grid-cols-[0.85fr_1.15fr]">
      <aside className="grid gap-3 rounded-md border border-border bg-surface p-4">
        <p className="text-sm font-semibold text-primary">{question.title}</p>
        <h3 className="text-lg font-semibold text-foreground">{question.prompt}</h3>
        {question.cuePoints.length ? (
          <ul className="grid gap-2 text-sm text-foreground">
            {question.cuePoints.map((point) => (
              <li key={point}>- {point}</li>
            ))}
          </ul>
        ) : null}
        <div className="grid gap-1 rounded-md bg-surface-sunken p-3 text-sm text-muted-foreground">
          <span>Preparation: {question.preparationSeconds ?? 0}s</span>
          <span>Speaking: {question.answerSeconds ?? 60}s</span>
        </div>
      </aside>
      <section className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!isRecording ? (
            <Button type="button" onClick={startRecording} variant="outline">
              <Mic className="h-4 w-4" aria-hidden="true" />
              Record local preview
            </Button>
          ) : (
            <Button type="button" onClick={stopRecording} variant="outline">
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop <span role="timer">{formatTime(recordingSeconds)}</span>
            </Button>
          )}
          <span className="text-sm text-muted-foreground">
            The recording stays in this tab. A transcript is required for saved scoring.
          </span>
        </div>
        {localRecordingUrl ? (
          <audio
            controls
            src={localRecordingUrl}
            className="w-full"
            aria-label="Local speaking response preview"
          />
        ) : null}
        <textarea
          value={speaking.transcript}
          onChange={(event) =>
            setSpeaking({
              ...speaking,
              questionId: question.id,
              transcript: event.target.value,
              durationSec: recordingSeconds || speaking.durationSec,
            })
          }
          aria-label={`Transcript for ${question.title}`}
          className="min-h-[44vh] rounded-md border border-border bg-surface px-4 py-3 text-sm leading-7 outline-none focus:ring-2 focus:ring-primary"
          placeholder="Type or edit your spoken transcript here..."
        />
      </section>
    </div>
  );
}

function isAnswered(answer?: { value: string; selectedOptionId: string | null }) {
  return Boolean(answer?.selectedOptionId || answer?.value?.trim());
}

function firstWritingTaskId(sections: MockSection[]) {
  return sections.find((section) => section.skill === "WRITING")?.writingTasks[0]?.id ?? "";
}

function firstSpeakingQuestionId(sections: MockSection[]) {
  return sections.find((section) => section.skill === "SPEAKING")?.speakingQuestions[0]?.id ?? "";
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}
