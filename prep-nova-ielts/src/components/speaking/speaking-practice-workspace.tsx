"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
} from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  speakingDisclaimer,
  speakingPartDescriptions,
  speakingPartLabels,
} from "@/constants/speaking";

type SpeakingQuestion = {
  id: string;
  title: string;
  prompt: string;
  cuePoints: string[];
  topic: string;
  part: number;
  difficulty: string;
  preparationSeconds: number;
  answerSeconds: number;
};

type SpeakingFeedback = {
  estimatedBand: number;
  fluencyAndCoherence: number;
  lexicalResource: number;
  grammaticalRangeAndAccuracy: number;
  pronunciationEstimate: number;
  answerRelevance: number;
  pauses: string[];
  repetition: string[];
  vocabularyRange: string[];
  strengths: string[];
  mainProblems: string[];
  suggestedBetterAnswer: string;
  nextPracticeRecommendation: string;
  assessmentBasis: string;
  disclaimer: string;
};

type Usage = {
  planSlug: string;
  used: number;
  limit: number;
  remaining: number;
};

type RecordingState =
  "idle" | "recording" | "paused" | "uploading" | "ready" | "error";
type MicrophoneState =
  "unchecked" | "checking" | "ready" | "silent" | "denied" | "unavailable";

export function SpeakingPracticeWorkspace({
  questions,
  initialUsage,
  aiEnabled,
  initialQuestionId,
  sessionTitle,
}: {
  questions: SpeakingQuestion[];
  initialUsage: Usage;
  aiEnabled: boolean;
  initialQuestionId?: string | null;
  sessionTitle?: string | null;
}) {
  const router = useRouter();
  const requestedIndex = questions.findIndex(
    (item) => item.id === initialQuestionId,
  );
  const [currentIndex, setCurrentIndex] = useState(
    requestedIndex >= 0 ? requestedIndex : 0,
  );
  const question = questions[currentIndex] ?? null;
  const [usage, setUsage] = useState(initialUsage);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [microphoneState, setMicrophoneState] =
    useState<MicrophoneState>("unchecked");
  const [microphoneLabel, setMicrophoneLabel] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const recordingSecondsRef = useRef(0);
  const [preparationRemaining, setPreparationRemaining] = useState(
    question?.preparationSeconds ?? 0,
  );
  const [preparationStarted, setPreparationStarted] = useState(false);
  const [preparationNotes, setPreparationNotes] = useState("");
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null);
  const playbackUrlRef = useRef<string | null>(null);
  const [transcript, setTranscript] = useState("");
  const [feedback, setFeedback] = useState<SpeakingFeedback | null>(null);
  const [feedbackProvider, setFeedbackProvider] = useState<string | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [waveformLevels, setWaveformLevels] = useState<number[]>(() =>
    Array(14).fill(0.18),
  );
  const [isPending, startTransition] = useTransition();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const meterContextRef = useRef<AudioContext | null>(null);
  const meterFrameRef = useRef<number | null>(null);

  const availableParts = useMemo(
    () => [...new Set(questions.map((item) => item.part))].sort(),
    [questions],
  );

  const stopWaveformMeter = useCallback(() => {
    if (meterFrameRef.current !== null)
      cancelAnimationFrame(meterFrameRef.current);
    meterFrameRef.current = null;
    const context = meterContextRef.current;
    meterContextRef.current = null;
    if (context && context.state !== "closed")
      void context.close().catch(() => undefined);
    setWaveformLevels(Array(14).fill(0.18));
  }, []);

  function startWaveformMeter(stream: MediaStream) {
    stopWaveformMeter();
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 256;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      meterContextRef.current = context;

      const update = () => {
        analyser.getByteTimeDomainData(samples);
        const bucketSize = Math.floor(samples.length / 14);
        const levels = Array.from({ length: 14 }, (_, bucket) => {
          let peak = 0;
          const start = bucket * bucketSize;
          const end = bucket === 13 ? samples.length : start + bucketSize;
          for (let index = start; index < end; index += 1) {
            peak = Math.max(peak, Math.abs(samples[index] - 128) / 128);
          }
          return Math.min(Math.max(peak * 2.8, 0.12), 1);
        });
        setWaveformLevels(levels);
        meterFrameRef.current = requestAnimationFrame(update);
      };
      update();
    } catch {
      setWaveformLevels(Array(14).fill(0.28));
    }
  }

  const stopRecording = useCallback(() => {
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  function toggleRecordingPause() {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === "recording") {
      recorder.pause();
      setRecordingState("paused");
      setMessage("Recording paused. Resume when you are ready to continue.");
    } else if (recorder.state === "paused") {
      recorder.resume();
      setRecordingState("recording");
      setMessage("Recording resumed.");
    }
  }

  useEffect(() => {
    if (!preparationStarted) return;
    const interval = window.setInterval(() => {
      setPreparationRemaining((current) => {
        if (current <= 1) {
          window.clearInterval(interval);
          return 0;
        }
        return current - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [preparationStarted]);

  useEffect(() => {
    if (recordingState !== "recording" || !question) return;
    const interval = window.setInterval(() => {
      recordingSecondsRef.current += 1;
      setRecordingSeconds(recordingSecondsRef.current);
      if (recordingSecondsRef.current >= question.answerSeconds)
        stopRecording();
    }, 1000);
    return () => window.clearInterval(interval);
  }, [question, recordingState, stopRecording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (playbackUrlRef.current) URL.revokeObjectURL(playbackUrlRef.current);
      stopWaveformMeter();
    };
  }, [stopWaveformMeter]);

  useEffect(() => {
    function updateConnection() {
      const online = navigator.onLine;
      setIsOnline(online);
      if (!online)
        setMessage(
          "Connection lost. Keep this page open; retry when you are online.",
        );
    }
    updateConnection();
    window.addEventListener("online", updateConnection);
    window.addEventListener("offline", updateConnection);
    return () => {
      window.removeEventListener("online", updateConnection);
      window.removeEventListener("offline", updateConnection);
    };
  }, []);

  function startPreparation() {
    if (!question) return;
    if (microphoneState !== "ready") {
      setMessage(
        "Complete the microphone check before starting preparation time.",
      );
      return;
    }
    setPreparationRemaining(question.preparationSeconds);
    setPreparationStarted(true);
    setMessage(
      "Preparation time has started. Recording unlocks when the timer reaches zero.",
    );
  }

  async function startRecording() {
    if (!question || !navigator.mediaDevices?.getUserMedia) {
      setMicrophoneState("unavailable");
      setRecordingState("error");
      setMessage(
        "Audio recording is not supported in this browser. Enter a transcript manually.",
      );
      return;
    }
    if (microphoneState !== "ready") {
      setMessage("Complete the microphone check before recording.");
      return;
    }

    try {
      setMessage(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      startWaveformMeter(stream);
      const mimeType = getSupportedMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      recorderRef.current = recorder;
      chunksRef.current = [];
      recordingSecondsRef.current = 0;
      setRecordingSeconds(0);

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onerror = () => {
        stopWaveformMeter();
        setRecordingState("error");
        setMessage(
          "The recording could not be completed. Check microphone permissions.",
        );
      };
      recorder.onstop = () => {
        stopWaveformMeter();
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        void uploadRecording(blob, question.id, recordingSecondsRef.current);
      };

      recorder.start(500);
      setRecordingState("recording");
    } catch {
      setRecordingState("error");
      setMessage(
        "Microphone access was blocked or unavailable. Allow microphone access, or enter a transcript manually.",
      );
    }
  }

  async function checkMicrophone() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicrophoneState("unavailable");
      setMessage(
        "This browser does not provide microphone recording. You can use typed practice instead.",
      );
      return;
    }

    setMicrophoneState("checking");
    setMessage("Speak normally while PrepNova checks the microphone input.");
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      const track = stream.getAudioTracks()[0];
      setMicrophoneLabel(track?.label || "Available microphone");
      const level = await measureMicrophoneLevel(stream);

      if (level < 0.01) {
        setMicrophoneState("silent");
        setMessage(
          "A microphone was found, but no clear input was detected. Speak and run the check again.",
        );
        return;
      }

      setMicrophoneState("ready");
      setMessage("Microphone is ready. You can begin this practice question.");
    } catch {
      setMicrophoneState("denied");
      setMessage(
        "Microphone permission was denied or no input device is available. Update browser permissions and retry.",
      );
    } finally {
      stream?.getTracks().forEach((item) => item.stop());
    }
  }

  async function uploadRecording(
    blob: Blob,
    speakingQuestionId: string,
    durationSec: number,
  ) {
    setRecordingState("uploading");
    setMessage(
      aiEnabled
        ? "Uploading and transcribing your answer..."
        : "Uploading your answer...",
    );

    if (playbackUrlRef.current) URL.revokeObjectURL(playbackUrlRef.current);
    const localPlaybackUrl = URL.createObjectURL(blob);
    playbackUrlRef.current = localPlaybackUrl;
    setPlaybackUrl(localPlaybackUrl);

    const data = new FormData();
    data.append(
      "file",
      new File([blob], `speaking-answer.${extensionForMimeType(blob.type)}`, {
        type: blob.type,
      }),
    );
    data.append("speakingQuestionId", speakingQuestionId);
    data.append("durationSec", String(Math.max(durationSec, 1)));
    data.append(
      "preparationSec",
      String(
        Math.max((question?.preparationSeconds ?? 0) - preparationRemaining, 0),
      ),
    );
    if (submissionId) data.append("submissionId", submissionId);

    try {
      const response = await fetch("/api/speaking/recordings", {
        method: "POST",
        body: data,
      });
      const body = (await response.json().catch(() => null)) as {
        submissionId?: string;
        audioUrl?: string;
        transcript?: string;
        warning?: string | null;
        usage?: Usage;
        error?: string;
      } | null;

      if (!response.ok || !body?.submissionId || !body.audioUrl) {
        setRecordingState("error");
        setMessage(
          body?.error ??
            "The recording could not be uploaded. Enter a transcript manually.",
        );
        return;
      }

      setSubmissionId(body.submissionId);
      setAudioUrl(body.audioUrl);
      if (body.transcript) setTranscript(body.transcript);
      if (body.usage) setUsage(body.usage);
      setRecordingState("ready");
      setMessage(
        body.warning ??
          (body.transcript
            ? "Recording saved and transcript generated. Review it before requesting feedback."
            : "Recording saved. Add or edit the transcript before requesting feedback."),
      );
    } catch {
      setRecordingState("error");
      setMessage(
        navigator.onLine
          ? "The upload was interrupted. Your recording is still available for playback; retry the answer or enter a transcript manually."
          : "Connection lost before the recording could upload. Reconnect, then retry the answer or enter a transcript manually.",
      );
    }
  }

  function requestFeedback(finishAfter = false) {
    if (!question) return;
    if (["recording", "paused", "uploading"].includes(recordingState)) {
      setMessage("End and save the current answer before requesting feedback.");
      return;
    }
    if (!isOnline) {
      setMessage("Reconnect before saving this answer or requesting feedback.");
      return;
    }
    if (!transcript.trim()) {
      setMessage(
        audioUrl
          ? "Review or enter the transcript before requesting feedback. Audio alone cannot support text-based scoring."
          : "Enter a transcript before requesting feedback.",
      );
      return;
    }

    startTransition(async () => {
      setMessage("Saving your answer and preparing feedback...");
      try {
        const response = await fetch("/api/speaking/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            speakingQuestionId: question.id,
            submissionId,
            audioUrl,
            transcript,
            durationSec: recordingSeconds,
            preparationSec: Math.max(
              question.preparationSeconds - preparationRemaining,
              0,
            ),
          }),
        });
        const body = (await response.json().catch(() => null)) as {
          submissionId?: string;
          resultUrl?: string;
          criteria?: SpeakingFeedback | null;
          provider?: string | null;
          limitReached?: boolean;
          usage?: Usage;
          error?: string;
        } | null;

        if (!response.ok || !body?.submissionId || !body.resultUrl) {
          setMessage(body?.error ?? "Unable to save this speaking answer.");
          return;
        }

        setSubmissionId(body.submissionId);
        setResultUrl(body.resultUrl);
        setFeedback(body.criteria ?? null);
        setFeedbackProvider(body.provider ?? null);
        setIsSubmitted(true);
        if (body.usage) setUsage(body.usage);
        setMessage(
          body.limitReached
            ? "Answer saved. Your monthly AI feedback limit has been reached."
            : "Answer saved and feedback is ready.",
        );

        if (finishAfter) {
          router.push(body.resultUrl);
        }
      } catch {
        setMessage(
          navigator.onLine
            ? "Saving was interrupted. Your transcript remains here; try again."
            : "Connection lost before the answer could be saved. Reconnect and try again.",
        );
      }
    });
  }

  function moveToQuestion(index: number) {
    if (index < 0 || index >= questions.length) return;
    clearAnswer(false);
    setCurrentIndex(index);
    const next = questions[index];
    setPreparationRemaining(next.preparationSeconds);
    setPreparationStarted(false);
    setPreparationNotes("");
    router.replace(
      `/speaking/practice?questionId=${encodeURIComponent(next.id)}`,
      { scroll: false },
    );
  }

  function moveToPart(part: number) {
    const nextIndex = questions.findIndex((item) => item.part === part);
    if (nextIndex >= 0) moveToQuestion(nextIndex);
  }

  function retryAnswer() {
    const preserveDraft = !isSubmitted;
    clearAnswer(preserveDraft);
    if (question) {
      setPreparationRemaining(question.preparationSeconds);
      setPreparationStarted(false);
    }
    setMessage("Ready for another recording.");
  }

  function clearAnswer(preserveDraft: boolean) {
    stopRecording();
    stopWaveformMeter();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (playbackUrlRef.current) URL.revokeObjectURL(playbackUrlRef.current);
    playbackUrlRef.current = null;
    setPlaybackUrl(null);
    setAudioUrl(null);
    setTranscript("");
    setFeedback(null);
    setFeedbackProvider(null);
    setResultUrl(null);
    setIsSubmitted(false);
    setRecordingState("idle");
    setRecordingSeconds(0);
    recordingSecondsRef.current = 0;
    if (!preserveDraft) setSubmissionId(null);
  }

  if (!question) {
    return (
      <main className="mx-auto grid max-w-xl justify-items-center gap-3 px-6 py-16 text-center">
        <PrepNovaStateIllustration name="empty-tests" className="h-48 w-auto" />
        <h1 className="text-xl font-bold text-foreground">
          No speaking prompts are available
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          There are no published speaking questions in this practice session
          yet.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/speaking")}
        >
          Return to Speaking
        </Button>
      </main>
    );
  }

  const preparationComplete =
    question.preparationSeconds === 0 ||
    (preparationStarted && preparationRemaining === 0);
  const canRecord =
    microphoneState === "ready" &&
    recordingState !== "uploading" &&
    preparationComplete;

  return (
    <div className="min-h-[calc(100svh-4rem)] w-full pb-24 xl:pb-0">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-surface/92 shadow-[0_8px_24px_rgba(15,35,70,0.06)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-[1440px] gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-sm font-medium text-speaking-strong">
                Speaking practice
              </p>
              <h1 className="text-lg font-semibold text-foreground">
                {sessionTitle || "Speaking practice session"}
              </h1>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-medium text-foreground">
                <PrepNovaIcon name="timer" className="h-4 w-4 text-speaking-strong" />
                {formatTime(recordingSeconds)} /{" "}
                {formatTime(question.answerSeconds)}
              </span>
              <span>{speakingPartLabels[question.part]}</span>
              <span>
                Question {currentIndex + 1} of {questions.length}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${isOnline ? "bg-success" : "bg-destructive"}`}
                />
                {isOnline ? "Online" : "Connection lost"}
              </span>
            </div>
          </div>
          <div
            className="flex gap-2 overflow-x-auto"
            aria-label="Speaking parts"
          >
            {availableParts.map((part) => (
              <Button
                key={part}
                type="button"
                className="min-h-11"
                variant={question.part === part ? "default" : "outline"}
                disabled={
                  recordingState === "recording" ||
                  recordingState === "uploading" ||
                  isPending
                }
                onClick={() => moveToPart(part)}
              >
                {speakingPartLabels[part]}
              </Button>
            ))}
          </div>
          <div
            className="h-1.5 overflow-hidden rounded-full bg-muted"
            aria-label="Session progress"
          >
            <div
              className="h-full rounded-full bg-speaking transition-[width]"
              style={{
                width: `${((currentIndex + 1) / questions.length) * 100}%`,
              }}
            />
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-5 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,1.42fr)_minmax(18rem,0.58fr)]">
        <section
          className="rounded-[18px] border border-speaking/20 bg-surface p-4 shadow-card lg:col-start-2 lg:row-start-1"
          aria-labelledby="microphone-check-title"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <h2
                id="microphone-check-title"
                className="font-semibold text-foreground"
              >
                Microphone preflight
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Resolve permission and speak during the input check before any
                preparation timer starts.
              </p>
              <p
                className="mt-1 text-sm font-medium text-foreground"
                role="status"
                aria-live="polite"
              >
                {microphoneStatusLabel(microphoneState)}
                {microphoneLabel ? ` · ${microphoneLabel}` : ""}
              </p>
            </div>
            <Button
              type="button"
              variant={microphoneState === "ready" ? "secondary" : "outline"}
              disabled={
                microphoneState === "checking" || recordingState === "recording"
              }
              onClick={checkMicrophone}
            >
              {microphoneState === "checking" ? (
                <PrepNovaIcon name="refresh" className="h-4 w-4 animate-spin" />
              ) : microphoneState === "ready" ? (
                <PrepNovaIcon name="check" className="h-4 w-4" />
              ) : (
                <PrepNovaIcon name="microphone" className="h-4 w-4" />
              )}
              {microphoneState === "checking"
                ? "Checking input..."
                : microphoneState === "ready"
                  ? "Check again"
                  : "Check microphone"}
            </Button>
          </div>
        </section>
        <section className="grid content-start gap-5 rounded-[24px] border border-speaking/20 bg-surface p-5 shadow-[0_18px_44px_rgba(91,58,200,0.10)] lg:col-start-1 lg:row-span-2 lg:row-start-1 sm:p-6">
          <Card className="border-0 bg-transparent shadow-none">
            <CardHeader className="p-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-[radial-gradient(circle_at_35%_30%,#ffffff_0_8%,#d6c8ff_24%,#8b5cf6_55%,#4326a8_100%)] shadow-[0_10px_30px_rgba(91,58,200,0.28)] ring-4 ring-speaking/10"
                    aria-hidden="true"
                  >
                    <span className="h-7 w-7 rounded-full bg-surface/45 blur-[1px]" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-speaking-strong">
                      AI examiner
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Practice prompt
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {question.topic || "General"} -{" "}
                  {question.difficulty.toLowerCase()}
                </span>
              </div>
              <CardTitle>{question.prompt}</CardTitle>
              <CardDescription>
                {speakingPartDescriptions[question.part]}
              </CardDescription>
            </CardHeader>
            {question.part === 2 && question.cuePoints.length ? (
              <CardContent className="px-0 pb-0">
                <p className="mb-2 text-sm font-medium text-foreground">
                  You should say:
                </p>
                <ul className="grid gap-2 text-sm text-muted-foreground">
                  {question.cuePoints.map((point) => (
                    <li key={point} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      {point}
                    </li>
                  ))}
                </ul>
              </CardContent>
            ) : null}
          </Card>

          {question.part === 2 ? (
            <div className="grid gap-3 rounded-[18px] border border-speaking/15 bg-speaking-subtle/35 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    Preparation timer
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Use short notes; do not write a script.
                  </p>
                </div>
                <p className="font-mono text-2xl font-semibold text-foreground">
                  {formatTime(preparationRemaining)}
                </p>
              </div>
              {!preparationStarted ? (
                <Button
                  type="button"
                  variant="outline"
                  disabled={microphoneState !== "ready"}
                  onClick={startPreparation}
                >
                  <PrepNovaIcon name="timer" className="h-4 w-4" />
                  Start preparation
                </Button>
              ) : preparationRemaining > 0 ? (
                <p className="text-sm text-muted-foreground">
                  Preparation in progress...
                </p>
              ) : (
                <p className="inline-flex items-center gap-2 text-sm font-medium text-foreground">
                  <PrepNovaIcon
                    name="check"
                    className="h-4 w-4 text-speaking-strong"
                  />
                  Preparation complete. Start speaking when ready.
                </p>
              )}
              <label className="grid gap-1.5 text-sm font-medium text-foreground">
                Preparation notes
                <textarea
                  value={preparationNotes}
                  onChange={(event) => setPreparationNotes(event.target.value)}
                  className="min-h-24 rounded-md border border-input bg-background px-3 py-2 text-sm font-normal leading-6 outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Add short cue words for this session…"
                  maxLength={1000}
                />
                <span className="text-xs font-normal text-muted-foreground">
                  Private scratch notes for the current session.
                </span>
              </label>
            </div>
          ) : null}

          <div className="grid justify-items-center gap-4 rounded-[18px] border border-speaking/15 bg-speaking-subtle/20 p-6 text-center">
            <div
              className="flex h-14 items-end justify-center gap-1"
              aria-hidden="true"
            >
              {waveformLevels.map((level, index) => (
                <span
                  key={index}
                  className={`w-1.5 rounded-full transition-[height] duration-75 ${recordingState === "recording" ? "bg-speaking" : "bg-speaking/30"}`}
                  style={{ height: `${Math.round(10 + level * 44)}px` }}
                />
              ))}
            </div>
            {recordingState === "recording" || recordingState === "paused" ? (
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  onClick={toggleRecordingPause}
                >
                  {recordingState === "recording" ? (
                    <PrepNovaIcon name="pause" className="h-5 w-5" />
                  ) : (
                    <PrepNovaIcon name="play" className="h-5 w-5" />
                  )}
                  {recordingState === "recording" ? "Pause" : "Resume"}
                </Button>
                <Button
                  type="button"
                  size="lg"
                  variant="destructive"
                  onClick={stopRecording}
                >
                  <PrepNovaIcon name="close" className="h-5 w-5" />
                  End answer
                </Button>
              </div>
            ) : (
              <Button
                type="button"
                size="lg"
                className="h-16 min-w-48"
                disabled={!canRecord}
                onClick={startRecording}
                title="Start recording"
              >
                {recordingState === "uploading" ? (
                  <PrepNovaIcon
                    name="refresh"
                    className="h-5 w-5 animate-spin"
                  />
                ) : (
                  <PrepNovaIcon name="microphone" className="h-5 w-5" />
                )}
                {recordingState === "uploading"
                  ? "Saving recording"
                  : "Record answer"}
              </Button>
            )}
            <p className="text-sm text-muted-foreground">
              {recordingState === "recording"
                ? `Recording ${formatTime(recordingSeconds)}`
                : microphoneState === "ready"
                  ? "Microphone checked. Recording starts only when you press the button."
                  : "Complete the microphone check above before recording."}
            </p>
            {playbackUrl ? (
              <audio
                className="w-full max-w-md"
                controls
                preload="metadata"
                src={playbackUrl}
              />
            ) : null}
          </div>
        </section>

        <section className="grid content-start gap-4 lg:col-start-2 lg:row-start-2">
          <aside className="rounded-xl border border-speaking/20 bg-speaking-subtle p-4">
            <h2 className="font-semibold text-foreground">Session tips</h2>
            <ul className="mt-3 grid gap-2 text-sm leading-6 text-muted-foreground">
              <li>Answer the question directly before adding detail.</li>
              <li>Use natural examples instead of memorised scripts.</li>
              <li>Review the transcript only after the answer ends.</li>
            </ul>
            <p className="mt-4 border-t border-speaking/15 pt-3 text-[11px] font-semibold text-muted-foreground">
              {usage.remaining} of {usage.limit} AI feedback checks remaining
            </p>
          </aside>
          <div
            className={`${["recording", "paused", "uploading"].includes(recordingState) ? "hidden" : "grid"} gap-2 rounded-[16px] border border-border bg-surface p-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-semibold text-foreground">Transcript</h2>
                <p className="text-sm text-muted-foreground">
                  Review automatic text or enter it manually in fallback mode.
                </p>
              </div>
              <span className="text-xs font-medium text-muted-foreground">
                {transcript.trim().split(/\s+/).filter(Boolean).length} words
              </span>
            </div>
            <textarea
              className="min-h-48 rounded-md border border-input bg-background px-3 py-2 text-sm leading-6 outline-none focus:ring-2 focus:ring-ring"
              value={transcript}
              disabled={isSubmitted}
              onChange={(event) => setTranscript(event.target.value)}
              placeholder="Your transcript will appear here. You can also type it manually."
              maxLength={30000}
            />
          </div>

          <div
            className={`${["recording", "paused", "uploading"].includes(recordingState) ? "hidden" : "grid"} gap-3 rounded-[16px] border border-border bg-surface p-4`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-semibold text-foreground">Feedback</h2>
                <p className="text-sm text-muted-foreground">
                  Feedback uses the transcript and timing evidence available.
                </p>
              </div>
              {!isSubmitted ? (
                <Button
                  type="button"
                  disabled={
                    isPending ||
                    !isOnline ||
                    ["recording", "paused", "uploading"].includes(
                      recordingState,
                    ) ||
                    !transcript.trim()
                  }
                  onClick={() => requestFeedback(false)}
                >
                  {isPending ? (
                    <PrepNovaIcon
                      name="refresh"
                      className="h-4 w-4 animate-spin"
                    />
                  ) : null}
                  Generate feedback
                </Button>
              ) : null}
            </div>

            {feedback ? (
              <div className="grid gap-3">
                <div className="grid gap-2 sm:grid-cols-3">
                  <Metric
                    label="Estimated band"
                    value={feedback.estimatedBand.toFixed(1)}
                  />
                  <Metric
                    label="Fluency"
                    value={feedback.fluencyAndCoherence.toFixed(1)}
                  />
                  <Metric
                    label="Lexical"
                    value={feedback.lexicalResource.toFixed(1)}
                  />
                </div>
                <div className="rounded-md bg-muted/40 p-3 text-sm text-muted-foreground">
                  <p className="font-medium text-foreground">Next practice</p>
                  <p className="mt-1">{feedback.nextPracticeRecommendation}</p>
                </div>
                {feedbackProvider === "mock" ? (
                  <p className="inline-flex gap-2 text-sm text-muted-foreground">
                    <PrepNovaIcon
                      name="info"
                      className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                    />
                    Mock mode is active. Pronunciation is not acoustically
                    assessed.
                  </p>
                ) : null}
              </div>
            ) : isSubmitted ? (
              <p className="text-sm text-muted-foreground">
                The answer was saved without AI feedback because the monthly
                limit was reached.
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                Record or type an answer, check the transcript, then generate
                feedback.
              </p>
            )}
          </div>

          {message ? (
            <div
              className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              {message}
            </div>
          ) : null}

          <p className="text-xs leading-5 text-muted-foreground">
            {speakingDisclaimer}
          </p>
        </section>
      </main>

      <div className="sticky bottom-0 z-20 border-t border-border bg-surface">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <Button
            type="button"
            disabled={!isSubmitted || currentIndex >= questions.length - 1}
            onClick={() => moveToQuestion(currentIndex + 1)}
          >
            Next question
            <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={
              recordingState === "recording" ||
              recordingState === "uploading" ||
              isPending
            }
            onClick={retryAnswer}
          >
            <PrepNovaIcon name="retry" className="h-4 w-4" />
            Retry
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={
              isPending ||
              !isOnline ||
              ["recording", "paused", "uploading"].includes(recordingState)
            }
            onClick={() => {
              if (resultUrl) router.push(resultUrl);
              else requestFeedback(true);
            }}
          >
            Finish test
          </Button>
          <Button asChild variant="ghost" className="sm:ml-auto">
            <Link href="/speaking">
              <PrepNovaIcon name="history" className="h-4 w-4" />
              Speaking history
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border p-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold text-foreground">{value}</p>
    </div>
  );
}

function getSupportedMimeType() {
  const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}

function extensionForMimeType(mimeType: string) {
  if (mimeType.includes("mp4")) return "m4a";
  if (mimeType.includes("mpeg")) return "mp3";
  if (mimeType.includes("wav")) return "wav";
  return "webm";
}

function microphoneStatusLabel(state: MicrophoneState) {
  switch (state) {
    case "checking":
      return "Checking microphone input";
    case "ready":
      return "Microphone ready";
    case "silent":
      return "Microphone found; no clear input detected";
    case "denied":
      return "Microphone permission denied or device unavailable";
    case "unavailable":
      return "Recording unsupported in this browser";
    default:
      return "Microphone not checked";
  }
}

async function measureMicrophoneLevel(stream: MediaStream) {
  const audioContext = new AudioContext();
  const source = audioContext.createMediaStreamSource(stream);
  const analyser = audioContext.createAnalyser();
  analyser.fftSize = 512;
  source.connect(analyser);

  const samples = new Uint8Array(analyser.fftSize);
  let peak = 0;

  try {
    for (let check = 0; check < 12; check += 1) {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 100));
      analyser.getByteTimeDomainData(samples);
      for (const sample of samples) {
        peak = Math.max(peak, Math.abs(sample - 128) / 128);
      }
    }
  } finally {
    source.disconnect();
    await audioContext.close();
  }

  return peak;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remaining.toString().padStart(2, "0")}`;
}
