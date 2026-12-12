"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type CSSProperties,
} from "react";
import {
  PrepNovaIcon,
  PrepNovaStateIllustration,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";
import {
  createWritingDraftBackup,
  getWritingDraftRecoveryCandidate,
  parseWritingDraftBackup,
  writingDraftStorageKey,
  type WritingDraftBackup,
} from "@/lib/writing-draft-recovery";

type WritingTask = {
  id: string;
  title: string;
  prompt: string;
  taskType: "TASK_1" | "TASK_2";
  category: string;
  topic: string;
  difficulty: string;
  imageUrl: string;
  modelAnswer: string;
  wordMin: number;
  durationMinutes: number;
};

type WritingDraft = {
  id: string;
  writingTaskId: string;
  content: string;
  timeSpentSec: number | null;
  updatedAt: string;
};

type SaveSnapshot = {
  writingTaskId: string;
  content: string;
  timeSpentSec: number;
};

type SavePhase =
  "idle" | "queued" | "saving" | "saved" | "restored" | "offline" | "error";
type WorkspaceMessage = { tone: "error" | "info"; text: string };

type WritingWorkspaceProps = {
  draftStorageScope: string;
  tasks: WritingTask[];
  drafts: WritingDraft[];
  usage: {
    planSlug: string;
    used: number;
    limit: number;
    remaining: number;
    windowLimit: number | null;
    windowDays: number;
    nextCheckAt: string | null;
  };
};

const AUTOSAVE_DELAY_MS = 1_200;
const CLEAR_UNDO_WINDOW_MS = 10_000;

export function WritingWorkspace({
  draftStorageScope,
  tasks,
  drafts,
  usage,
}: WritingWorkspaceProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const taskId = searchParams.get("taskId");
  const initialTask =
    tasks.find((task) => task.id === taskId) ?? tasks[0] ?? null;
  const initialDraft = initialTask
    ? (drafts.find((draft) => draft.writingTaskId === initialTask.id) ?? null)
    : null;

  const [selectedTaskId] = useState(initialTask?.id ?? "");
  const [content, setContent] = useState(initialDraft?.content ?? "");
  const [elapsedSeconds, setElapsedSeconds] = useState(
    initialDraft?.timeSpentSec ?? 0,
  );
  const [savePhase, setSavePhase] = useState<SavePhase>(
    initialDraft ? "restored" : "idle",
  );
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(
    initialDraft ? formatSavedTime(initialDraft.updatedAt) : null,
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [hasQueuedChanges, setHasQueuedChanges] = useState(false);
  const [recoveryCandidate, setRecoveryCandidate] =
    useState<WritingDraftBackup | null>(null);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [clearDialogOpen, setClearDialogOpen] = useState(false);
  const [imageZoomOpen, setImageZoomOpen] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [textSize, setTextSize] = useState(16);
  const [timerHidden, setTimerHidden] = useState(false);
  const [promptPanePercent, setPromptPanePercent] = useState(48);
  const [clearedDraft, setClearedDraft] = useState<SaveSnapshot | null>(null);
  const [message, setMessage] = useState<WorkspaceMessage | null>(null);
  const [isPending, startTransition] = useTransition();
  const workspaceRef = useRef<HTMLElement>(null);
  const from = searchParams.get("from");
  // Inside a full mock or the diagnostic only the picked task is shown.
  const fromMock = from === "mock" || from === "diagnostic";
  const exitHref =
    from === "mock" ? "/full-mock" : from === "diagnostic" ? "/tests/diagnostic" : "/writing";

  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? tasks[0] ?? null;
  const wordCount = useMemo(() => countWords(content), [content]);
  const timeLimitSec = (selectedTask?.durationMinutes ?? 60) * 60;
  const secondsRemaining = Math.max(0, timeLimitSec - elapsedSeconds);
  const timeUp = Boolean(selectedTask) && secondsRemaining <= 0;
  const autoSubmittedRef = useRef(false);

  const currentTaskIdRef = useRef(initialTask?.id ?? "");
  const contentRef = useRef(initialDraft?.content ?? "");
  const elapsedSecondsRef = useRef(initialDraft?.timeSpentSec ?? 0);
  const submissionIdRef = useRef(initialDraft?.id ?? null);
  const savedDraftsRef = useRef(
    new Map(
      [...drafts]
        .reverse()
        .map((draft) => [draft.writingTaskId, draft] as const),
    ),
  );
  const workingCopiesRef = useRef(
    new Map(
      [...drafts]
        .reverse()
        .map(
          (draft) =>
            [
              draft.writingTaskId,
              { content: draft.content, timeSpentSec: draft.timeSpentSec ?? 0 },
            ] as const,
        ),
    ),
  );
  const dirtyTaskIdsRef = useRef(new Set<string>());
  const pendingSavesRef = useRef(new Map<string, SaveSnapshot>());
  const activeSavePromiseRef = useRef<Promise<boolean> | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  // Set while a response is being submitted: a draft save landing after the
  // server has scored the response would open a new, duplicate draft.
  const submittingRef = useRef(false);

  const getCurrentSnapshot = useCallback(
    (): SaveSnapshot => ({
      writingTaskId: currentTaskIdRef.current,
      content: contentRef.current,
      timeSpentSec: elapsedSecondsRef.current,
    }),
    [],
  );

  const storeDeviceBackup = useCallback(
    (snapshot: SaveSnapshot) => {
      try {
        const backup = createWritingDraftBackup({
          ...snapshot,
          storageScope: draftStorageScope,
        });
        window.localStorage.setItem(
          writingDraftStorageKey(draftStorageScope, snapshot.writingTaskId),
          JSON.stringify(backup),
        );
      } catch {
        setMessage({
          tone: "error",
          text: "This browser could not keep a device backup. Use Save draft before leaving.",
        });
      }
    },
    [draftStorageScope],
  );

  const removeMatchingDeviceBackup = useCallback(
    (snapshot: SaveSnapshot) => {
      try {
        const key = writingDraftStorageKey(
          draftStorageScope,
          snapshot.writingTaskId,
        );
        const backup = parseWritingDraftBackup(
          window.localStorage.getItem(key),
          draftStorageScope,
          snapshot.writingTaskId,
        );
        if (
          backup?.content === snapshot.content &&
          backup.timeSpentSec <= snapshot.timeSpentSec
        ) {
          window.localStorage.removeItem(key);
        }
      } catch {
        // A successful server save is enough when storage is unavailable.
      }
    },
    [draftStorageScope],
  );

  const queueSnapshot = useCallback(
    (snapshot: SaveSnapshot) => {
      if (!snapshot.writingTaskId) return;
      pendingSavesRef.current.set(snapshot.writingTaskId, snapshot);
      dirtyTaskIdsRef.current.add(snapshot.writingTaskId);
      workingCopiesRef.current.set(snapshot.writingTaskId, {
        content: snapshot.content,
        timeSpentSec: snapshot.timeSpentSec,
      });
      storeDeviceBackup(snapshot);
      setHasQueuedChanges(true);
      setSaveError(null);
      setSavePhase((current) => {
        if (typeof navigator !== "undefined" && !navigator.onLine)
          return "offline";
        return current === "saving" ? current : "queued";
      });
    },
    [storeDeviceBackup, setSavePhase],
  );

  const drainSaveQueue = useCallback(async (): Promise<boolean> => {
    if (activeSavePromiseRef.current) return activeSavePromiseRef.current;

    const operation = (async () => {
      if (!navigator.onLine) {
        setSavePhase("offline");
        return false;
      }

      while (pendingSavesRef.current.size) {
        const entry = pendingSavesRef.current.entries().next().value as
          [string, SaveSnapshot] | undefined;
        if (!entry) break;
        const [writingTaskId, snapshot] = entry;
        pendingSavesRef.current.delete(writingTaskId);

        if (!navigator.onLine) {
          pendingSavesRef.current.set(writingTaskId, snapshot);
          setSavePhase("offline");
          return false;
        }

        if (currentTaskIdRef.current === writingTaskId) setSavePhase("saving");
        setSaveError(null);

        try {
          const response = await fetch("/api/writing/submissions/draft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(snapshot),
          });
          const body = (await response.json().catch(() => null)) as {
            submissionId?: string;
            error?: string;
          } | null;

          if (!response.ok || !body?.submissionId) {
            pendingSavesRef.current.set(writingTaskId, snapshot);
            setSaveError(
              body?.error ??
                "The server could not save a queued Writing draft.",
            );
            setSavePhase("error");
            return false;
          }

          const savedAt = new Date().toISOString();
          savedDraftsRef.current.set(writingTaskId, {
            id: body.submissionId,
            writingTaskId,
            content: snapshot.content,
            timeSpentSec: snapshot.timeSpentSec,
            updatedAt: savedAt,
          });
          removeMatchingDeviceBackup(snapshot);

          const hasNewerChanges = pendingSavesRef.current.has(writingTaskId);
          if (!hasNewerChanges) dirtyTaskIdsRef.current.delete(writingTaskId);

          if (currentTaskIdRef.current === writingTaskId) {
            submissionIdRef.current = body.submissionId;
            if (!hasNewerChanges && contentRef.current === snapshot.content) {
              setLastSavedAt(formatSavedTime(savedAt));
              setSavePhase("saved");
            } else {
              setSavePhase("queued");
            }
          }
        } catch {
          pendingSavesRef.current.set(writingTaskId, snapshot);
          const offline = !navigator.onLine;
          setSaveError(
            offline ? null : "A network error interrupted autosave.",
          );
          setSavePhase(offline ? "offline" : "error");
          return false;
        }
      }

      setHasQueuedChanges(false);
      return true;
    })();

    activeSavePromiseRef.current = operation;
    const result = await operation;
    activeSavePromiseRef.current = null;

    return result;
  }, [removeMatchingDeviceBackup, setSavePhase]);

  const inspectDeviceRecovery = useCallback(
    (writingTaskId: string) => {
      try {
        const key = writingDraftStorageKey(draftStorageScope, writingTaskId);
        const backup = parseWritingDraftBackup(
          window.localStorage.getItem(key),
          draftStorageScope,
          writingTaskId,
        );
        if (
          backup &&
          currentTaskIdRef.current === writingTaskId &&
          backup.content === contentRef.current
        ) {
          setRecoveryCandidate(null);
          return;
        }
        const savedDraft = savedDraftsRef.current.get(writingTaskId) ?? null;
        const candidate = getWritingDraftRecoveryCandidate(
          backup,
          savedDraft
            ? { content: savedDraft.content, updatedAt: savedDraft.updatedAt }
            : null,
        );

        setRecoveryCandidate(candidate);
        if (backup && !candidate) window.localStorage.removeItem(key);
      } catch {
        setRecoveryCandidate(null);
      }
    },
    [draftStorageScope],
  );

  useEffect(() => {
    if (!selectedTaskId) return;
    const timer = window.setTimeout(
      () => inspectDeviceRecovery(selectedTaskId),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [inspectDeviceRecovery, selectedTaskId]);

  useEffect(() => {
    if (!selectedTask || timeUp) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((current) => {
        const next = Math.min(timeLimitSec, current + 1);
        elapsedSecondsRef.current = next;
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [selectedTask, timeLimitSec, timeUp]);

  useEffect(() => {
    if (!selectedTask) return;
    const interval = window.setInterval(() => {
      if (submittingRef.current || !contentRef.current.trim()) return;
      queueSnapshot(getCurrentSnapshot());
      void drainSaveQueue();
    }, 30_000);

    return () => window.clearInterval(interval);
  }, [drainSaveQueue, getCurrentSnapshot, queueSnapshot, selectedTask]);

  useEffect(() => {
    function handleOffline() {
      if (dirtyTaskIdsRef.current.has(currentTaskIdRef.current)) {
        queueSnapshot(getCurrentSnapshot());
      }
      setSavePhase("offline");
    }

    function handleOnline() {
      if (pendingSavesRef.current.size) {
        setSavePhase("queued");
        void drainSaveQueue();
      } else {
        setSavePhase(
          savedDraftsRef.current.has(currentTaskIdRef.current)
            ? "saved"
            : "idle",
        );
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState !== "hidden" || submittingRef.current) return;
      if (dirtyTaskIdsRef.current.has(currentTaskIdRef.current)) {
        queueSnapshot(getCurrentSnapshot());
        void drainSaveQueue();
      }
    }

    function handleBeforeUnload() {
      if (
        dirtyTaskIdsRef.current.has(currentTaskIdRef.current) ||
        Boolean(contentRef.current.trim())
      ) {
        storeDeviceBackup(getCurrentSnapshot());
      }
    }

    const offlineStatusTimer = !navigator.onLine
      ? window.setTimeout(() => setSavePhase("offline"), 0)
      : null;
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      if (offlineStatusTimer !== null) window.clearTimeout(offlineStatusTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [drainSaveQueue, getCurrentSnapshot, queueSnapshot, storeDeviceBackup]);

  useEffect(() => {
    if (!clearedDraft) return;
    const timer = window.setTimeout(
      () => setClearedDraft(null),
      CLEAR_UNDO_WINDOW_MS,
    );
    return () => window.clearTimeout(timer);
  }, [clearedDraft]);

  useEffect(
    () => () => {
      if (autosaveTimerRef.current !== null)
        window.clearTimeout(autosaveTimerRef.current);
    },
    [],
  );

  function scheduleAutosave(snapshot: SaveSnapshot) {
    if (submittingRef.current) return;
    queueSnapshot(snapshot);
    if (autosaveTimerRef.current !== null)
      window.clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      void drainSaveQueue();
    }, AUTOSAVE_DELAY_MS);
  }

  function updateCurrentContent(nextContent: string) {
    contentRef.current = nextContent;
    setContent(nextContent);
    setMessage(null);
    setRecoveryCandidate(null);
    setRecoveryNotice(null);
    const snapshot = getCurrentSnapshot();
    scheduleAutosave(snapshot);
  }

  function saveDraft() {
    if (!selectedTask) return;
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    queueSnapshot(getCurrentSnapshot());
    void drainSaveQueue();
  }

  function restoreDeviceDraft() {
    if (
      !recoveryCandidate ||
      recoveryCandidate.writingTaskId !== currentTaskIdRef.current
    )
      return;
    const restored = recoveryCandidate;
    contentRef.current = restored.content;
    elapsedSecondsRef.current = restored.timeSpentSec;
    setContent(restored.content);
    setElapsedSeconds(restored.timeSpentSec);
    setRecoveryCandidate(null);
    setRecoveryNotice(
      `Draft restored from this device (${formatSavedTime(restored.savedAt)}).`,
    );
    scheduleAutosave({
      writingTaskId: restored.writingTaskId,
      content: restored.content,
      timeSpentSec: restored.timeSpentSec,
    });
  }

  function keepServerDraft() {
    if (!recoveryCandidate) return;
    try {
      window.localStorage.removeItem(
        writingDraftStorageKey(
          draftStorageScope,
          recoveryCandidate.writingTaskId,
        ),
      );
    } catch {
      // Keeping the server draft does not depend on local storage cleanup succeeding.
    }
    setRecoveryCandidate(null);
    setRecoveryNotice("Kept the latest server-saved draft.");
  }

  function confirmClear() {
    const snapshot = getCurrentSnapshot();
    setClearedDraft(snapshot);
    setClearDialogOpen(false);
    updateCurrentContent("");
  }

  function undoClear() {
    if (
      !clearedDraft ||
      clearedDraft.writingTaskId !== currentTaskIdRef.current
    )
      return;
    const snapshot = clearedDraft;
    setClearedDraft(null);
    contentRef.current = snapshot.content;
    elapsedSecondsRef.current = snapshot.timeSpentSec;
    setContent(snapshot.content);
    setElapsedSeconds(snapshot.timeSpentSec);
    setRecoveryNotice(
      "Cleared text restored. Autosave is updating your draft.",
    );
    scheduleAutosave(snapshot);
  }

  function submit() {
    if (!selectedTask) return;
    if (wordCount < 30) {
      setMessage({
        tone: "error",
        text: "Write at least 30 words before submitting for feedback.",
      });
      return;
    }

    if (submittingRef.current) return;
    submittingRef.current = true;
    startTransition(async () => {
      setMessage({
        tone: "info",
        text: "Saving your draft before feedback is prepared...",
      });
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      queueSnapshot(getCurrentSnapshot());
      const saved = await drainSaveQueue();
      if (!saved) {
        submittingRef.current = false;
        setMessage({
          tone: "error",
          text: navigator.onLine
            ? "Your response is backed up on this device, but it could not be saved. Retry before submitting."
            : "You are offline. Your changes are queued on this device; reconnect before submitting.",
        });
        return;
      }

      setMessage({
        tone: "info",
        text: "Draft saved. Preparing your estimated feedback...",
      });
      try {
        const response = await fetch("/api/writing/submissions/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            writingTaskId: selectedTask.id,
            submissionId: submissionIdRef.current,
            content: contentRef.current,
            timeSpentSec: elapsedSecondsRef.current,
          }),
        });
        const body = (await response.json().catch(() => null)) as {
          resultUrl?: string;
          error?: string;
          limitReached?: boolean;
        } | null;

        if (!response.ok || !body?.resultUrl) {
          submittingRef.current = false;
          setMessage({
            tone: "error",
            text: body?.error ?? "Unable to submit this response.",
          });
          return;
        }

        try {
          window.localStorage.removeItem(
            writingDraftStorageKey(draftStorageScope, selectedTask.id),
          );
        } catch {
          // The server has the submitted response even if local cleanup fails.
        }
        router.push(body.resultUrl);
      } catch {
        submittingRef.current = false;
        setMessage({
          tone: "error",
          text: "Submission was interrupted. Your draft is saved; retry when your connection is stable.",
        });
      }
    });
  }

  async function saveBeforeLeaving(progressText: string) {
    if (
      !dirtyTaskIdsRef.current.has(currentTaskIdRef.current) &&
      !contentRef.current.trim()
    ) {
      return true;
    }
    setMessage({ tone: "info", text: progressText });
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    queueSnapshot(getCurrentSnapshot());
    return drainSaveQueue();
  }

  function leaveTo(destination: string, progressText: string) {
    startTransition(async () => {
      const saved = await saveBeforeLeaving(progressText);
      if (!saved) {
        setMessage({
          tone: "error",
          text: "Your latest changes are backed up on this device but are not yet saved to your account. Retry the save before leaving.",
        });
        return;
      }
      setExitDialogOpen(false);
      router.push(destination);
    });
  }

  function openTaskType(destination: "/writing/task-1" | "/writing/task-2") {
    const currentRoute =
      selectedTask?.taskType === "TASK_1"
        ? "/writing/task-1"
        : "/writing/task-2";
    if (destination === currentRoute) return;
    leaveTo(destination, "Saving your draft before switching parts...");
  }

  function resizePanes(clientX: number) {
    const bounds = workspaceRef.current?.getBoundingClientRect();
    if (!bounds?.width) return;
    const percent = ((clientX - bounds.left) / bounds.width) * 100;
    setPromptPanePercent(Math.min(65, Math.max(32, percent)));
  }

  function restartTimer() {
    autoSubmittedRef.current = false;
    elapsedSecondsRef.current = 0;
    setElapsedSeconds(0);
    scheduleAutosave({ ...getCurrentSnapshot(), timeSpentSec: 0 });
  }
  const isClient = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const submitRef = useRef(submit);
  const timerRanRef = useRef(false);
  useEffect(() => {
    submitRef.current = submit;
  });
  useEffect(() => {
    if (!timeUp) {
      timerRanRef.current = true;
      return;
    }
    // Like the real test, a response is collected when time runs out.
    if (
      timerRanRef.current &&
      !autoSubmittedRef.current &&
      countWords(contentRef.current) >= 30
    ) {
      autoSubmittedRef.current = true;
      submitRef.current();
    }
  }, [timeUp]);

  if (!selectedTask) {
    return (
      <section className="mx-auto grid max-w-xl justify-items-center gap-3 px-6 py-16 text-center">
        <PrepNovaStateIllustration name="empty-tests" className="h-48 w-auto" />
        <h1 className="text-xl font-bold text-foreground">
          No writing task is available
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          No published task is available in this workspace yet. Choose the other
          task type or try again later.
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push("/writing")}
        >
          Return to Writing
        </Button>
      </section>
    );
  }

  const partNumber = selectedTask.taskType === "TASK_1" ? 1 : 2;
  const promptParagraphs = selectedTask.prompt
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const belowMinimum = wordCount < selectedTask.wordMin;
  const editorLocked = isPending || timeUp;

  if (!isClient) return null;

  // Rendered on <body>, like the real computer-delivered test: a full screen
  // that covers the app sidebar and keeps its own light exam colours.
  return createPortal(
    <div
      className="cd-exam fixed inset-0 z-[70] flex flex-col bg-[var(--cd-bg)] text-[color:var(--cd-ink)]"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <header className="shrink-0 border-b border-[color:var(--cd-line)] bg-[var(--cd-bg)]">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-2 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <span className="select-none whitespace-nowrap text-[17px] font-bold leading-none">
              IELTS Writing
            </span>
            <span className="hidden min-w-0 truncate text-sm text-[color:var(--cd-muted)] md:inline">
              {selectedTask.title}
            </span>
          </div>
          <button
            type="button"
            role="timer"
            aria-label={`${formatTime(secondsRemaining)} remaining. Select to ${timerHidden ? "show" : "hide"} the timer.`}
            onClick={() => setTimerHidden((value) => !value)}
            className={`inline-flex min-h-9 items-center gap-2 rounded px-3 text-[15px] font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] ${
              secondsRemaining <= 300 && !timerHidden
                ? "text-[color:var(--cd-danger)]"
                : "text-[color:var(--cd-ink)]"
            }`}
          >
            <PrepNovaIcon name="timer" className="h-4 w-4" />
            {timerHidden ? "Show time" : timeLeftLabel(secondsRemaining)}
          </button>
          <div className="flex items-center justify-end gap-1.5 text-[color:var(--cd-muted)]">
            <span className="hidden text-xs lg:inline-flex">
              <WritingSaveStatus
                phase={savePhase}
                lastSavedAt={lastSavedAt}
                error={saveError}
                hasQueuedChanges={hasQueuedChanges}
                onRetry={saveDraft}
              />
            </span>
            <div
              className="hidden items-center border border-[color:var(--cd-line)] sm:inline-flex"
              role="group"
              aria-label="Text size"
            >
              {[14, 16, 18].map((size) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={textSize === size}
                  aria-label={`Text size ${size}`}
                  onClick={() => setTextSize(size)}
                  className={`grid h-8 w-8 place-items-center font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] ${
                    textSize === size
                      ? "bg-[var(--cd-ink)] text-[color:var(--cd-on-ink)]"
                      : "text-[color:var(--cd-muted)] hover:bg-[var(--cd-soft)]"
                  }`}
                  style={{ fontSize: `${size - 3}px` }}
                >
                  A
                </button>
              ))}
            </div>
            <ThemeToggle />
            <button
              type="button"
              disabled={isPending}
              onClick={() => setExitDialogOpen(true)}
              aria-label="Save and exit"
              className="inline-flex min-h-9 items-center gap-1.5 px-2 text-sm font-semibold hover:bg-[var(--cd-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] disabled:opacity-50"
            >
              <PrepNovaIcon name="close" className="h-5 w-5" />
              <span className="hidden sm:inline">Exit</span>
            </button>
          </div>
        </div>
      </header>

      <div className="shrink-0 px-4 pt-3 sm:px-6">
        <div className="border border-[color:var(--cd-line)] bg-[var(--cd-part-bg)] px-4 py-3">
          <p className="text-[15px] font-bold">Part {partNumber}</p>
          <p className="mt-0.5 text-[15px]">
            You should spend about {selectedTask.durationMinutes} minutes on
            this task. Write at least {selectedTask.wordMin} words.
          </p>
        </div>
      </div>

      <main
        ref={workspaceRef}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 lg:grid lg:grid-cols-[minmax(0,var(--writing-prompt))_14px_minmax(360px,var(--writing-answer))] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden"
        style={
          {
            "--writing-prompt": `${promptPanePercent}fr`,
            "--writing-answer": `${100 - promptPanePercent}fr`,
          } as CSSProperties
        }
      >
        <section
          aria-label={`Writing Task ${partNumber} question`}
          className="exam-scroll min-w-0 pb-6 pr-1 leading-[1.65] lg:min-h-0 lg:overflow-y-auto lg:pr-5"
          style={{ fontSize: `${textSize}px` }}
        >
          <div className="grid gap-3">
            {promptParagraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>

          {selectedTask.imageUrl ? (
            <figure className="mt-5 grid max-w-[760px] gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedTask.imageUrl}
                alt={`${selectedTask.title} task visual`}
                className="w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setImageZoomOpen(true)}
                className="inline-flex min-h-9 justify-self-end items-center gap-1.5 border border-[color:var(--cd-line)] bg-[var(--cd-bg)] px-2.5 text-xs font-bold hover:bg-[var(--cd-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)]"
                aria-label={`Enlarge ${selectedTask.title} task visual`}
              >
                <PrepNovaIcon name="fullscreen" className="h-4 w-4" />
                Zoom
              </button>
            </figure>
          ) : null}
        </section>

        <div
          role="separator"
          tabIndex={0}
          aria-label="Resize question and answer panels"
          aria-orientation="vertical"
          aria-valuemin={32}
          aria-valuemax={65}
          aria-valuenow={Math.round(promptPanePercent)}
          className="group relative hidden cursor-col-resize touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] lg:block"
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            resizePanes(event.clientX);
          }}
          onPointerMove={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId)) {
              resizePanes(event.clientX);
            }
          }}
          onPointerUp={(event) =>
            event.currentTarget.releasePointerCapture(event.pointerId)
          }
          onKeyDown={(event) => {
            if (event.key === "ArrowLeft") {
              event.preventDefault();
              setPromptPanePercent((value) => Math.max(32, value - 2));
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              setPromptPanePercent((value) => Math.min(65, value + 2));
            }
          }}
        >
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--cd-line)]" />
          <span className="absolute left-1/2 top-1/2 grid h-7 w-3.5 -translate-x-1/2 -translate-y-1/2 place-items-center border border-[color:var(--cd-line)] bg-[var(--cd-bg)] text-[9px] leading-none text-[color:var(--cd-muted)]">
            ⋮
          </span>
        </div>

        <section
          aria-labelledby="writing-response-heading"
          className="flex min-w-0 flex-col gap-2 lg:min-h-0 lg:pl-5"
        >
          <h2 id="writing-response-heading" className="sr-only">
            Your response to Writing Task {partNumber}
          </h2>

          {recoveryCandidate ? (
            <div
              className="border border-[color:var(--cd-warn-line)] bg-[var(--cd-warn-bg)] p-3 text-sm leading-6"
              role="status"
              aria-live="polite"
            >
              <p className="font-bold">
                A newer draft was found on this device
              </p>
              <p className="mt-1">
                Device copy saved {formatSavedTime(recoveryCandidate.savedAt)}.
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={restoreDeviceDraft}>
                  Restore device draft
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={keepServerDraft}
                >
                  Keep server draft
                </Button>
              </div>
            </div>
          ) : null}

          {recoveryNotice ? (
            <div
              className="border border-[color:var(--cd-ok-line)] bg-[var(--cd-ok-bg)] px-3 py-2 text-sm"
              role="status"
              aria-live="polite"
            >
              {recoveryNotice}
            </div>
          ) : null}

          <label htmlFor="writing-response" className="sr-only">
            Writing response
          </label>
          <textarea
            id="writing-response"
            className="min-h-[50svh] flex-1 resize-none border border-[color:var(--cd-input-line)] bg-[var(--cd-bg)] px-3 py-2.5 leading-[1.6] text-[color:var(--cd-ink)] outline-none focus:border-[color:var(--cd-focus)] focus:shadow-[0_0_0_1px_var(--cd-focus)] read-only:bg-[var(--cd-soft)] lg:min-h-0"
            style={{ fontSize: `${textSize}px` }}
            value={content}
            aria-describedby="writing-word-guidance"
            readOnly={editorLocked}
            onChange={(event) => updateCurrentContent(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
          />
          <div
            id="writing-word-guidance"
            className="flex flex-wrap items-center justify-between gap-2 text-[15px]"
          >
            <button
              type="button"
              disabled={editorLocked || !content}
              onClick={() => setClearDialogOpen(true)}
              className="min-h-8 px-1 text-xs text-[color:var(--cd-muted)] underline-offset-2 hover:underline disabled:opacity-40"
            >
              Clear text
            </button>
            <span className="tabular-nums">Words: {wordCount}</span>
          </div>

          {clearedDraft ? (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border border-[color:var(--cd-warn-line)] bg-[var(--cd-warn-bg)] px-3 py-2 text-sm"
              role="status"
              aria-live="polite"
            >
              <span>Response cleared.</span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={undoClear}
              >
                Undo clear
              </Button>
            </div>
          ) : null}

          {message ? (
            <div
              role={message.tone === "error" ? "alert" : "status"}
              className={`border px-3 py-2 text-sm ${
                message.tone === "error"
                  ? "border-[color:var(--cd-error-line)] bg-[var(--cd-error-bg)] text-[color:var(--cd-danger)]"
                  : "border-[color:var(--cd-info-line)] bg-[var(--cd-info-bg)]"
              }`}
            >
              {message.text}
            </div>
          ) : null}
        </section>
      </main>

      <footer className="safe-bottom shrink-0 border-t border-[color:var(--cd-line)] bg-[var(--cd-bg)]">
        <div className="flex items-stretch">
          <nav aria-label="Writing parts" className="flex min-w-0 flex-1">
            {(["TASK_1", "TASK_2"] as const).map((taskType, index) => {
              const active = taskType === selectedTask.taskType;
              if (fromMock && !active) return null;
              return (
                <button
                  key={taskType}
                  type="button"
                  aria-current={active ? "step" : undefined}
                  disabled={isPending}
                  onClick={() =>
                    openTaskType(
                      taskType === "TASK_1"
                        ? "/writing/task-1"
                        : "/writing/task-2",
                    )
                  }
                  className={`flex min-h-14 flex-1 items-center justify-center gap-3 border-r border-[color:var(--cd-line)] px-4 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--cd-focus)] ${
                    active
                      ? "border-t-[3px] border-t-[color:var(--cd-ink)] bg-[var(--cd-bg)] font-bold"
                      : "bg-[var(--cd-soft)] text-[color:var(--cd-muted)] hover:bg-[var(--cd-soft)]"
                  }`}
                >
                  <span>Part {index + 1}</span>
                  {active ? (
                    <span className="text-sm font-normal tabular-nums text-[color:var(--cd-muted)]">
                      {wordCount} words
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
          <span
            suppressHydrationWarning
            className="hidden max-w-[260px] items-center px-4 text-[11px] leading-4 text-[color:var(--cd-muted)] xl:flex"
          >
            {usageLabel(usage)}
          </span>
          <button
            type="button"
            disabled={isPending}
            aria-busy={isPending}
            aria-label="Submit"
            title="Submit"
            onClick={() => setSubmitDialogOpen(true)}
            className="m-2 inline-flex min-h-10 items-center gap-2 bg-[var(--cd-ink)] px-4 text-sm font-bold text-[color:var(--cd-on-ink)] hover:bg-[var(--cd-ink-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)] focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {isPending ? (
              <PrepNovaIcon name="refresh" className="h-4 w-4 animate-spin" />
            ) : (
              <PrepNovaIcon name="check" className="h-5 w-5" />
            )}
            <span>{isPending ? "Submitting..." : "Submit"}</span>
          </button>
        </div>
      </footer>

      <WritingImageZoomDialog
        open={imageZoomOpen}
        src={selectedTask.imageUrl}
        alt={`${selectedTask.title} task visual`}
        onClose={() => setImageZoomOpen(false)}
      />
      <ConfirmWritingDialog
        open={clearDialogOpen}
        title="Clear this response?"
        description="This removes all text from the editor and updates the saved draft. You will have a short chance to undo after clearing."
        cancelLabel="Keep writing"
        confirmLabel="Clear response"
        destructive
        onClose={() => setClearDialogOpen(false)}
        onConfirm={confirmClear}
      />
      <ConfirmWritingDialog
        open={submitDialogOpen}
        title="Submit your response?"
        description={
          belowMinimum
            ? `You have written ${wordCount} words. Task ${partNumber} asks for at least ${selectedTask.wordMin} words, and shorter answers lose marks. After submitting you cannot change this response.`
            : `You have written ${wordCount} words. After submitting you cannot change this response.`
        }
        cancelLabel="Keep writing"
        confirmLabel="Submit"
        onClose={() => setSubmitDialogOpen(false)}
        onConfirm={() => {
          setSubmitDialogOpen(false);
          submit();
        }}
      />
      <ConfirmWritingDialog
        open={timeUp && !isPending && !exitDialogOpen}
        title="Time is up"
        description={
          wordCount >= 30
            ? `The ${selectedTask.durationMinutes} minutes for this task are over. Submit your ${wordCount}-word response to get your estimated band.`
            : `The ${selectedTask.durationMinutes} minutes for this task are over and you have written only ${wordCount} words. Restart the timer to try again.`
        }
        cancelLabel={wordCount >= 30 ? "Restart timer" : "Exit"}
        confirmLabel={wordCount >= 30 ? "Submit" : "Restart timer"}
        onClose={wordCount >= 30 ? restartTimer : () => setExitDialogOpen(true)}
        onConfirm={wordCount >= 30 ? submit : restartTimer}
      />
      <ExitAttemptDialog
        open={exitDialogOpen}
        saving={isPending}
        saveFailed={message?.tone === "error"}
        saveMessage={message?.tone === "error" ? message.text : null}
        onClose={() => setExitDialogOpen(false)}
        onSaveAndExit={() =>
          leaveTo(exitHref, "Saving your draft before leaving...")
        }
        onExitWithoutSaving={() => router.push(exitHref)}
      />
    </div>,
    document.body,
  );
}

function subscribeToNothing() {
  return () => {};
}

function WritingImageZoomDialog({
  open,
  src,
  alt,
  onClose,
}: {
  open: boolean;
  src: string;
  alt: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCloseRef.current();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open || !src) return null;
  return (
    <div
      className="fixed inset-0 z-[80] grid place-items-center bg-foreground/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Enlarged writing task visual"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="relative grid max-h-[92svh] w-full max-w-6xl place-items-center overflow-auto rounded-2xl bg-surface p-4 shadow-2xl sm:p-6">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface text-foreground shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Close enlarged task visual"
        >
          <PrepNovaIcon name="close" className="h-5 w-5" />
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          className="max-h-[82svh] max-w-full object-contain"
        />
      </div>
    </div>
  );
}

function WritingSaveStatus({
  phase,
  lastSavedAt,
  error,
  hasQueuedChanges,
  onRetry,
}: {
  phase: SavePhase;
  lastSavedAt: string | null;
  error: string | null;
  hasQueuedChanges: boolean;
  onRetry: () => void;
}) {
  const status = getSaveStatus(phase, lastSavedAt, hasQueuedChanges);
  const announce =
    phase === "offline" || phase === "error" || phase === "restored";

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 font-medium text-foreground">
      <span
        role={announce ? "status" : undefined}
        aria-live={announce ? "polite" : "off"}
        aria-atomic={announce ? "true" : undefined}
        className="inline-flex items-center gap-1.5"
      >
        <PrepNovaIcon
          name={status.icon}
          className={`h-4 w-4 ${phase === "saving" ? "animate-spin" : ""}`}
        />
        <span>{status.label}</span>
        {error ? <span className="sr-only">{error}</span> : null}
      </span>
      {phase === "error" ? (
        <button
          type="button"
          className="inline-flex min-h-8 items-center gap-1 rounded-sm px-1 text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onRetry}
        >
          <PrepNovaIcon name="refresh" className="h-3.5 w-3.5" />
          Retry save
        </button>
      ) : null}
    </span>
  );
}

function getSaveStatus(
  phase: SavePhase,
  lastSavedAt: string | null,
  hasQueuedChanges: boolean,
): { label: string; icon: PrepNovaIconName } {
  switch (phase) {
    case "queued":
      return { label: "Changes queued", icon: "save" };
    case "saving":
      return { label: "Saving...", icon: "refresh" };
    case "saved":
      return {
        label: lastSavedAt ? `Saved at ${lastSavedAt}` : "Saved",
        icon: "check",
      };
    case "restored":
      return {
        label: lastSavedAt
          ? `Draft restored - saved ${lastSavedAt}`
          : "Draft restored",
        icon: "retry",
      };
    case "offline":
      return {
        label: hasQueuedChanges
          ? "Offline - changes queued"
          : "Offline - draft available",
        icon: "wifi-off",
      };
    case "error":
      return { label: "Save failed - device backup kept", icon: "warning" };
    default:
      return { label: "Autosave ready", icon: "save" };
  }
}

function ConfirmWritingDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  destructive = false,
  onClose,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  destructive?: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const dialogId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      restoreFocusRef.current?.focus();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-foreground/45 p-0 sm:place-items-center sm:p-4">
      <div
        ref={dialogRef}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={`${dialogId}-title`}
        aria-describedby={`${dialogId}-description`}
        className="safe-bottom w-full max-w-lg rounded-t-2xl border border-border bg-surface p-5 shadow-[0_24px_64px_rgba(16,24,40,0.24)] sm:rounded-2xl sm:p-6"
      >
        <h2
          id={`${dialogId}-title`}
          className="text-xl font-semibold text-foreground"
        >
          {title}
        </h2>
        <p
          id={`${dialogId}-description`}
          className="mt-2 text-sm leading-6 text-muted-foreground"
        >
          {description}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            onClick={onClose}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={destructive ? "destructive" : "default"}
            onClick={onConfirm}
          >
            {destructive ? (
              <PrepNovaIcon name="trash" className="h-4 w-4" />
            ) : null}
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`;
}

function formatSavedTime(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "recently";
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function usageLabel(usage: WritingWorkspaceProps["usage"]) {
  if (usage.windowLimit === null) {
    return `${usage.remaining} of ${usage.limit} AI feedback checks remaining this month`;
  }
  if (usage.remaining > 0) {
    return `${usage.remaining} of ${usage.windowLimit} AI feedback checks left (${usage.windowLimit} every ${usage.windowDays} days)`;
  }
  const when = usage.nextCheckAt
    ? new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(usage.nextCheckAt))
    : null;
  return when
    ? `No AI feedback checks left. Next one frees up ${when}.`
    : "No AI feedback checks left this month.";
}

function timeLeftLabel(seconds: number) {
  if (seconds <= 0) return "Time is up";
  if (seconds < 60) return `${seconds} seconds left`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} left`;
}
