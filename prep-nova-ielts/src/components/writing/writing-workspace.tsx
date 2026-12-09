"use client";

import { useRouter, useSearchParams } from "next/navigation";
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
  PrepNovaSkillIcon,
  PrepNovaStateIllustration,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { writingTaskTypeLabels } from "@/constants/writing";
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

  const [selectedTaskId, setSelectedTaskId] = useState(initialTask?.id ?? "");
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
  const [clearedDraft, setClearedDraft] = useState<SaveSnapshot | null>(null);
  const [message, setMessage] = useState<WorkspaceMessage | null>(null);
  const [isPending, startTransition] = useTransition();

  const selectedTask =
    tasks.find((task) => task.id === selectedTaskId) ?? tasks[0] ?? null;
  const selectedTaskIndex = selectedTask
    ? tasks.findIndex((task) => task.id === selectedTask.id)
    : -1;
  const wordCount = useMemo(() => countWords(content), [content]);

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
    if (!selectedTask) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((current) => {
        const next = current + 1;
        elapsedSecondsRef.current = next;
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [selectedTask]);

  useEffect(() => {
    if (!selectedTask) return;
    const interval = window.setInterval(() => {
      if (!contentRef.current.trim()) return;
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
      if (document.visibilityState !== "hidden") return;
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

  function loadTask(nextTaskId: string) {
    if (nextTaskId === currentTaskIdRef.current) return;

    if (
      dirtyTaskIdsRef.current.has(currentTaskIdRef.current) ||
      Boolean(contentRef.current.trim())
    ) {
      queueSnapshot(getCurrentSnapshot());
      void drainSaveQueue();
    }
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }

    const nextTask =
      tasks.find((item) => item.id === nextTaskId) ?? tasks[0] ?? null;
    if (!nextTask) return;
    const savedDraft = savedDraftsRef.current.get(nextTask.id) ?? null;
    const workingCopy = workingCopiesRef.current.get(nextTask.id) ?? null;
    const nextContent = workingCopy?.content ?? savedDraft?.content ?? "";
    const nextElapsed =
      workingCopy?.timeSpentSec ?? savedDraft?.timeSpentSec ?? 0;

    currentTaskIdRef.current = nextTask.id;
    contentRef.current = nextContent;
    elapsedSecondsRef.current = nextElapsed;
    submissionIdRef.current = savedDraft?.id ?? null;
    setSelectedTaskId(nextTask.id);
    setContent(nextContent);
    setElapsedSeconds(nextElapsed);
    setLastSavedAt(savedDraft ? formatSavedTime(savedDraft.updatedAt) : null);
    setSaveError(null);
    setSavePhase(
      dirtyTaskIdsRef.current.has(nextTask.id)
        ? navigator.onLine
          ? "queued"
          : "offline"
        : savedDraft
          ? "restored"
          : navigator.onLine
            ? "idle"
            : "offline",
    );
    setRecoveryCandidate(null);
    setRecoveryNotice(null);
    setClearedDraft(null);
    setMessage(null);
    router.replace(`?taskId=${encodeURIComponent(nextTask.id)}`, {
      scroll: false,
    });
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
        setMessage({
          tone: "error",
          text: "Submission was interrupted. Your draft is saved; retry when your connection is stable.",
        });
      }
    });
  }

  function openSubmissionHistory() {
    startTransition(async () => {
      if (
        dirtyTaskIdsRef.current.has(currentTaskIdRef.current) ||
        Boolean(contentRef.current.trim())
      ) {
        setMessage({
          tone: "info",
          text: "Saving your draft before opening history...",
        });
        if (autosaveTimerRef.current !== null) {
          window.clearTimeout(autosaveTimerRef.current);
          autosaveTimerRef.current = null;
        }
        queueSnapshot(getCurrentSnapshot());
        const saved = await drainSaveQueue();
        if (!saved) {
          setMessage({
            tone: "error",
            text: "Your latest changes are backed up on this device but are not yet saved to your account. Retry the save before leaving.",
          });
          return;
        }
      }
      router.push("/writing/submissions");
    });
  }

  function openTaskType(destination: "/writing/task-1" | "/writing/task-2") {
    const currentRoute =
      selectedTask?.taskType === "TASK_1"
        ? "/writing/task-1"
        : "/writing/task-2";
    if (destination === currentRoute) return;
    startTransition(async () => {
      if (
        dirtyTaskIdsRef.current.has(currentTaskIdRef.current) ||
        Boolean(contentRef.current.trim())
      ) {
        setMessage({
          tone: "info",
          text: "Saving your draft before switching tasks...",
        });
        if (autosaveTimerRef.current !== null) {
          window.clearTimeout(autosaveTimerRef.current);
          autosaveTimerRef.current = null;
        }
        queueSnapshot(getCurrentSnapshot());
        const saved = await drainSaveQueue();
        if (!saved) {
          setMessage({
            tone: "error",
            text: "Your latest changes remain backed up on this device. Retry the save before switching tasks.",
          });
          return;
        }
      }
      router.push(destination);
    });
  }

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

  return (
    <div className="min-h-[calc(100svh-4rem)] w-full pb-24 xl:pb-0">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-white/92 shadow-[0_8px_24px_rgba(15,35,70,0.06)] backdrop-blur-xl">
        <div className="mx-auto grid max-w-[1440px] gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-writing-subtle">
                <PrepNovaSkillIcon name="writing" className="h-6 w-6" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-primary-subtle px-2.5 py-1 text-xs font-semibold text-primary">
                    Practice mode
                  </span>
                  <span className="text-sm font-medium text-muted-foreground">
                    {writingTaskTypeLabels[selectedTask.taskType]}
                  </span>
                </div>
                <h1 className="mt-1 truncate text-lg font-semibold text-foreground">
                  {selectedTask.title}
                </h1>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
                <PrepNovaIcon name="timer" className="h-4 w-4 text-primary" />
                Elapsed {formatTime(elapsedSeconds)}
              </span>
              <span aria-live="off">{wordCount} words</span>
              <span>
                {selectedTaskIndex + 1}/{tasks.length} prompts
              </span>
              <WritingSaveStatus
                phase={savePhase}
                lastSavedAt={lastSavedAt}
                error={saveError}
                hasQueuedChanges={hasQueuedChanges}
                onRetry={saveDraft}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div
              className="inline-flex rounded-xl border border-border bg-muted/60 p-1"
              role="tablist"
              aria-label="Writing task type"
            >
              {(["TASK_1", "TASK_2"] as const).map((taskType) => (
                <button
                  key={taskType}
                  type="button"
                  role="tab"
                  aria-selected={taskType === selectedTask.taskType}
                  disabled={isPending}
                  className={`min-h-11 rounded-lg px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    taskType === selectedTask.taskType
                      ? "bg-writing text-white shadow-sm"
                      : "text-muted-foreground hover:bg-white hover:text-foreground"
                  }`}
                  onClick={() =>
                    openTaskType(
                      taskType === "TASK_1"
                        ? "/writing/task-1"
                        : "/writing/task-2",
                    )
                  }
                >
                  {writingTaskTypeLabels[taskType]}
                </button>
              ))}
            </div>
            <span className="text-xs font-semibold text-muted-foreground">
              Prompt {selectedTaskIndex + 1} of {tasks.length}
            </span>
          </div>
          <div
            className="flex gap-2 overflow-x-auto pb-0.5"
            role="tablist"
            aria-label="Published writing prompts"
          >
            {tasks.map((task) => (
              <button
                key={task.id}
                type="button"
                role="tab"
                aria-selected={task.id === selectedTask.id}
                disabled={isPending}
                className={`min-h-11 shrink-0 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  task.id === selectedTask.id
                    ? "border-writing bg-writing text-white"
                    : "border-border bg-white text-muted-foreground hover:border-writing/40 hover:text-foreground"
                }`}
                onClick={() => loadTask(task.id)}
              >
                {writingTaskTypeLabels[task.taskType]} · {task.title}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] gap-4 px-4 py-5 sm:px-6 lg:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]">
        <aside className="grid content-start gap-4 rounded-[18px] border border-writing/20 bg-white p-4 shadow-card lg:sticky lg:top-24 lg:max-h-[calc(100vh-140px)] lg:overflow-y-auto">
          <details className="rounded-xl border border-information/25 bg-information-subtle/60 text-sm leading-6 text-foreground">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 font-semibold text-information focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <PrepNovaIcon name="info" className="h-4 w-4" />
              Practice workspace details
            </summary>
            <p className="border-t border-information/15 px-3 py-2.5">
              This is an untimed learning workspace. You may switch prompts,
              view learning aids, save, and retry. It is not an Exam Simulation;
              elapsed time is shown only for your review.
            </p>
          </details>

          <div>
            <h2 className="text-base font-semibold text-foreground">
              Question prompt
            </h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-muted-foreground">
              {selectedTask.prompt}
            </p>
          </div>

          {selectedTask.imageUrl ? (
            <figure className="relative rounded-xl border border-border p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={selectedTask.imageUrl}
                alt={`${selectedTask.title} task visual`}
                className="max-h-[420px] w-full rounded-md object-contain"
              />
              <button
                type="button"
                onClick={() => setImageZoomOpen(true)}
                className="absolute right-5 top-5 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border bg-white/95 px-3 text-xs font-bold text-foreground shadow-card backdrop-blur hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Enlarge ${selectedTask.title} task visual`}
              >
                <PrepNovaIcon
                  name="fullscreen"
                  className="h-4 w-4 text-writing-strong"
                />
                Zoom
              </button>
            </figure>
          ) : null}

          <dl className="grid gap-2 rounded-md bg-muted/40 p-3 text-sm sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <dt className="font-medium text-foreground">Category</dt>
              <dd className="text-muted-foreground">{selectedTask.category}</dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Topic</dt>
              <dd className="text-muted-foreground">
                {selectedTask.topic || "General"}
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Suggested minimum</dt>
              <dd className="text-muted-foreground">
                {selectedTask.wordMin} words
              </dd>
            </div>
            <div>
              <dt className="font-medium text-foreground">Suggested pace</dt>
              <dd className="text-muted-foreground">
                {selectedTask.durationMinutes} minutes
              </dd>
            </div>
          </dl>

          {selectedTask.modelAnswer ? (
            <details className="rounded-md border border-border p-3 text-sm">
              <summary className="cursor-pointer font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                View model answer (Practice only)
              </summary>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                Use this as a learning example, not as an official or unique
                correct response.
              </p>
              <p className="mt-3 whitespace-pre-line leading-6 text-muted-foreground">
                {selectedTask.modelAnswer}
              </p>
            </details>
          ) : null}
        </aside>

        <section
          className="grid content-start gap-3 rounded-[18px] border border-writing/15 bg-white p-4 shadow-card"
          aria-labelledby="writing-response-heading"
        >
          <div>
            <h2
              id="writing-response-heading"
              className="text-lg font-semibold text-foreground"
            >
              Your response
            </h2>
            <p
              id="writing-response-help"
              className="mt-1 text-sm text-muted-foreground"
            >
              Autosave starts after you pause typing. A device backup protects
              queued changes.
            </p>
          </div>

          {recoveryCandidate ? (
            <div
              className="rounded-md border border-warning/30 bg-warning-subtle p-4 text-sm leading-6 text-foreground"
              role="status"
              aria-live="polite"
            >
              <p className="font-semibold text-warning">
                A newer draft was found on this device
              </p>
              <p className="mt-1">
                Device copy saved {formatSavedTime(recoveryCandidate.savedAt)}.
                Restore it, or keep the server-saved version currently in the
                editor.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" size="sm" onClick={restoreDeviceDraft}>
                  <PrepNovaIcon name="retry" className="h-4 w-4" />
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
              className="rounded-md border border-success/30 bg-success-subtle px-3 py-2 text-sm text-success"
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
            className="min-h-[55svh] scroll-mb-32 rounded-xl border border-input bg-white px-4 py-3 text-base leading-7 outline-none focus:border-writing focus:ring-4 focus:ring-writing/10 disabled:cursor-wait disabled:bg-muted"
            value={content}
            aria-describedby="writing-response-help writing-word-guidance"
            aria-invalid={
              message?.tone === "error" && wordCount < 30 ? true : undefined
            }
            disabled={isPending}
            onChange={(event) => updateCurrentContent(event.target.value)}
            placeholder="Write your response here..."
            spellCheck
          />
          <p
            id="writing-word-guidance"
            className="text-sm text-muted-foreground"
          >
            {wordCount} words written. Suggested minimum: {selectedTask.wordMin}{" "}
            words.
          </p>

          {clearedDraft ? (
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-warning/30 bg-warning-subtle px-3 py-2 text-sm text-foreground"
              role="status"
              aria-live="polite"
            >
              <span>
                Response cleared. You can restore it for a few seconds.
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={undoClear}
              >
                <PrepNovaIcon name="undo" className="h-4 w-4" />
                Undo clear
              </Button>
            </div>
          ) : null}

          {message ? (
            <div
              role={message.tone === "error" ? "alert" : "status"}
              className={`rounded-md border px-3 py-2 text-sm ${
                message.tone === "error"
                  ? "border-destructive/30 bg-destructive-subtle text-destructive"
                  : "border-information/30 bg-information-subtle text-foreground"
              }`}
            >
              {message.text}
            </div>
          ) : null}

          <div className="safe-bottom sticky bottom-0 z-20 flex flex-wrap gap-2 border-t border-border bg-white/95 py-3 backdrop-blur-sm">
            <Button
              type="button"
              variant="outline"
              disabled={isPending || selectedTaskIndex <= 0}
              onClick={() =>
                loadTask(tasks[selectedTaskIndex - 1]?.id ?? selectedTask.id)
              }
            >
              <PrepNovaIcon
                name="chevron-right"
                className="h-4 w-4 rotate-180"
              />
              Previous task
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending || savePhase === "saving"}
              onClick={saveDraft}
            >
              <PrepNovaIcon name="save" className="h-4 w-4" />
              {savePhase === "saving" ? "Saving..." : "Save draft"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={isPending || !content}
              onClick={() => setClearDialogOpen(true)}
            >
              <PrepNovaIcon name="trash" className="h-4 w-4" />
              Clear response
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="sm:ml-auto"
              disabled={isPending}
              onClick={openSubmissionHistory}
            >
              Submission history
            </Button>
            <Button
              type="button"
              disabled={isPending}
              aria-busy={isPending}
              onClick={submit}
            >
              {isPending ? (
                <PrepNovaIcon name="refresh" className="h-4 w-4 animate-spin" />
              ) : (
                <PrepNovaIcon name="send" className="h-4 w-4" />
              )}
              {isPending
                ? "Preparing feedback..."
                : "Submit for estimated feedback"}
            </Button>
            <span className="basis-full text-right text-[10px] font-semibold text-muted-foreground">
              {usage.remaining} of {usage.limit} AI feedback checks remaining on{" "}
              {usage.planSlug}
            </span>
          </div>
        </section>
      </main>

      <WritingImageZoomDialog
        open={imageZoomOpen}
        src={selectedTask.imageUrl}
        alt={`${selectedTask.title} task visual`}
        onClose={() => setImageZoomOpen(false)}
      />
      <ClearWritingDialog
        open={clearDialogOpen}
        onClose={() => setClearDialogOpen(false)}
        onConfirm={confirmClear}
      />
    </div>
  );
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
      <div className="relative grid max-h-[92svh] w-full max-w-6xl place-items-center overflow-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6">
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-xl border border-border bg-white text-foreground shadow-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

function ClearWritingDialog({
  open,
  onClose,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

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
        aria-labelledby="clear-writing-title"
        aria-describedby="clear-writing-description"
        className="safe-bottom w-full max-w-lg rounded-t-2xl border border-border bg-white p-5 shadow-[0_24px_64px_rgba(16,24,40,0.24)] sm:rounded-2xl sm:p-6"
      >
        <h2
          id="clear-writing-title"
          className="text-xl font-semibold text-foreground"
        >
          Clear this response?
        </h2>
        <p
          id="clear-writing-description"
          className="mt-2 text-sm leading-6 text-muted-foreground"
        >
          This removes all text from the editor and updates the saved draft. You
          will have a short chance to undo after clearing.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            onClick={onClose}
          >
            Keep writing
          </Button>
          <Button type="button" variant="destructive" onClick={onConfirm}>
            <PrepNovaIcon name="trash" className="h-4 w-4" />
            Clear response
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
