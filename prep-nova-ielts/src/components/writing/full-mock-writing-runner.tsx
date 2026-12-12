"use client";

import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { ExitAttemptDialog } from "@/components/tests/exit-attempt-dialog";

type RunnerTask = {
  id: string;
  title: string;
  prompt: string;
  taskType: "TASK_1" | "TASK_2";
  imageUrl: string;
  wordMin: number;
  content: string;
  submissionId: string | null;
  submitted: boolean;
};

type Props = {
  durationMinutes: number;
  initialElapsedSec: number;
  tasks: RunnerTask[];
  usage: { remaining: number };
};

type Message = { tone: "error" | "info"; text: string };

const AUTOSAVE_DELAY_MS = 1_200;
const MIN_WORDS_TO_MARK = 30;
const EXIT_HREF = "/full-mock";

/**
 * The full mock's Writing section, run like the computer-delivered test: both
 * tasks on one screen behind Part 1 / Part 2 tabs, one 60-minute clock, one
 * Submit that hands in both responses. Each task keeps its own draft and
 * submission underneath, so feedback and the mock's bands work as before.
 */
export function FullMockWritingRunner({
  durationMinutes,
  initialElapsedSec,
  tasks,
  usage,
}: Props) {
  const router = useRouter();
  const timeLimitSec = durationMinutes * 60;
  const [activeId, setActiveId] = useState(
    () => (tasks.find((task) => !task.submitted) ?? tasks[0]).id,
  );
  const [contents, setContents] = useState<Record<string, string>>(() =>
    Object.fromEntries(tasks.map((task) => [task.id, task.content])),
  );
  const [submitted, setSubmitted] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(tasks.map((task) => [task.id, task.submitted])),
  );
  const [elapsed, setElapsed] = useState(
    Math.min(timeLimitSec, initialElapsedSec),
  );
  const [timerHidden, setTimerHidden] = useState(false);
  const [textSize, setTextSize] = useState(16);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState<Message | null>(null);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [exitDialogOpen, setExitDialogOpen] = useState(false);
  const [imageZoom, setImageZoom] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const contentsRef = useRef(contents);
  const elapsedRef = useRef(elapsed);
  const submissionIdsRef = useRef<Record<string, string | null>>(
    Object.fromEntries(tasks.map((task) => [task.id, task.submissionId])),
  );
  const dirtyRef = useRef(new Set<string>());
  const savingRef = useRef<Promise<boolean> | null>(null);
  const autosaveTimerRef = useRef<number | null>(null);
  // While responses are being marked, a draft save would open a duplicate draft.
  const submittingRef = useRef(false);

  const secondsRemaining = Math.max(0, timeLimitSec - elapsed);
  const timeUp = secondsRemaining <= 0;
  const active = tasks.find((task) => task.id === activeId) ?? tasks[0];
  const activeContent = contents[active.id] ?? "";
  const activeWords = countWords(activeContent);
  const pendingTasks = tasks.filter((task) => !submitted[task.id]);

  /** Save every task with unsaved changes; resolves true when all are saved. */
  const flushSaves = useCallback(async (): Promise<boolean> => {
    if (savingRef.current) await savingRef.current;
    const run = (async () => {
      const ids = [...dirtyRef.current];
      if (!ids.length) return true;
      setSaveState("saving");
      for (const id of ids) {
        dirtyRef.current.delete(id);
        try {
          const response = await fetch("/api/writing/submissions/draft", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              writingTaskId: id,
              content: contentsRef.current[id] ?? "",
              timeSpentSec: elapsedRef.current,
            }),
          });
          const body = (await response.json().catch(() => null)) as {
            submissionId?: string;
            error?: string;
          } | null;
          if (!response.ok || !body?.submissionId) {
            dirtyRef.current.add(id);
            setSaveState("error");
            return false;
          }
          submissionIdsRef.current[id] = body.submissionId;
        } catch {
          dirtyRef.current.add(id);
          setSaveState("error");
          return false;
        }
      }
      setSaveState(dirtyRef.current.size ? "idle" : "saved");
      return true;
    })();
    savingRef.current = run;
    const result = await run;
    savingRef.current = null;
    return result;
  }, []);

  // One clock for both tasks.
  useEffect(() => {
    if (timeUp || !pendingTasks.length) return;
    const interval = window.setInterval(() => {
      setElapsed((current) => {
        const next = Math.min(timeLimitSec, current + 1);
        elapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [pendingTasks.length, timeLimitSec, timeUp]);

  // Keep the clock on the server every 30 seconds, even without typing.
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (submittingRef.current) return;
      for (const task of tasks) {
        if (!submitted[task.id] && contentsRef.current[task.id]?.trim()) {
          dirtyRef.current.add(task.id);
        }
      }
      void flushSaves();
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [flushSaves, submitted, tasks]);

  useEffect(() => {
    function handleHidden() {
      if (document.visibilityState === "hidden" && !submittingRef.current) {
        void flushSaves();
      }
    }
    document.addEventListener("visibilitychange", handleHidden);
    return () => {
      document.removeEventListener("visibilitychange", handleHidden);
      if (autosaveTimerRef.current !== null) {
        window.clearTimeout(autosaveTimerRef.current);
      }
    };
  }, [flushSaves]);

  function updateContent(value: string) {
    const next = { ...contentsRef.current, [active.id]: value };
    contentsRef.current = next;
    setContents(next);
    setMessage(null);
    dirtyRef.current.add(active.id);
    if (autosaveTimerRef.current !== null) {
      window.clearTimeout(autosaveTimerRef.current);
    }
    autosaveTimerRef.current = window.setTimeout(() => {
      autosaveTimerRef.current = null;
      void flushSaves();
    }, AUTOSAVE_DELAY_MS);
  }

  function shortTasks() {
    return pendingTasks.filter(
      (task) => countWords(contentsRef.current[task.id] ?? "") < MIN_WORDS_TO_MARK,
    );
  }

  function submitAll() {
    const short = shortTasks();
    if (short.length) {
      setActiveId(short[0].id);
      setMessage({
        tone: "error",
        text: `${short.map(partLabel).join(" and ")} needs at least ${MIN_WORDS_TO_MARK} words before the test can be marked.`,
      });
      return;
    }

    if (submittingRef.current) return;
    startTransition(async () => {
      setMessage({ tone: "info", text: "Saving both responses..." });
      for (const task of pendingTasks) dirtyRef.current.add(task.id);
      const saved = await flushSaves();
      // From here on no autosave may run until marking has finished.
      submittingRef.current = saved;
      if (!saved) {
        setMessage({
          tone: "error",
          text: "Your responses could not be saved. Check your connection and submit again.",
        });
        return;
      }

      setMessage({
        tone: "info",
        text: "Submitted. Preparing feedback for both tasks...",
      });
      const results = await Promise.all(
        pendingTasks.map(async (task) => {
          try {
            const response = await fetch("/api/writing/submissions/submit", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                writingTaskId: task.id,
                submissionId: submissionIdsRef.current[task.id],
                content: contentsRef.current[task.id] ?? "",
                timeSpentSec: elapsedRef.current,
              }),
            });
            const body = (await response.json().catch(() => null)) as {
              error?: string;
            } | null;
            return { task, ok: response.ok, error: body?.error ?? null };
          } catch {
            return { task, ok: false, error: null };
          }
        }),
      );

      const failed = results.filter((result) => !result.ok);
      submittingRef.current = false;
      setSubmitted((current) => {
        const next = { ...current };
        for (const result of results) if (result.ok) next[result.task.id] = true;
        return next;
      });
      if (failed.length) {
        setActiveId(failed[0].task.id);
        setMessage({
          tone: "error",
          text:
            failed[0].error ??
            `${failed.map((result) => partLabel(result.task)).join(" and ")} could not be submitted. Your text is saved; try Submit again.`,
        });
        return;
      }
      router.push(EXIT_HREF);
      router.refresh();
    });
  }

  function restartTimer() {
    elapsedRef.current = 0;
    setElapsed(0);
    for (const task of pendingTasks) dirtyRef.current.add(task.id);
    void flushSaves();
  }

  function saveAndExit() {
    startTransition(async () => {
      const saved = await flushSaves();
      if (!saved) {
        setMessage({
          tone: "error",
          text: "Your latest changes are not saved yet. Retry before leaving.",
        });
        return;
      }
      setExitDialogOpen(false);
      router.push(EXIT_HREF);
    });
  }

  // Like the real test, both responses are collected when time runs out.
  const submitRef = useRef(submitAll);
  const timerRanRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  useEffect(() => {
    submitRef.current = submitAll;
  });
  useEffect(() => {
    if (!timeUp) {
      timerRanRef.current = true;
      autoSubmittedRef.current = false;
      return;
    }
    if (
      timerRanRef.current &&
      !autoSubmittedRef.current &&
      shortTasks().length === 0
    ) {
      autoSubmittedRef.current = true;
      submitRef.current();
    }
    // shortTasks reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeUp]);

  const isClient = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  if (!isClient) return null;

  const activeSubmitted = Boolean(submitted[active.id]);
  const promptParagraphs = active.prompt
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  const shortNow = pendingTasks.filter(
    (task) => countWords(contents[task.id] ?? "") < MIN_WORDS_TO_MARK,
  );
  const submitSummary = pendingTasks
    .map((task) => {
      const words = countWords(contents[task.id] ?? "");
      return `${partLabel(task)}: ${words} words${words < task.wordMin ? ` (asks for ${task.wordMin})` : ""}`;
    })
    .join(" · ");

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
              Full mock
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
            <span className="hidden text-xs lg:inline">
              {saveState === "saving"
                ? "Saving..."
                : saveState === "saved"
                  ? "Saved"
                  : saveState === "error"
                    ? "Save failed"
                    : "Autosave on"}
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
          <p className="text-[15px] font-bold">{partLabel(active)}</p>
          <p className="mt-0.5 text-[15px]">
            You should spend about {active.taskType === "TASK_1" ? 20 : 40}{" "}
            minutes on this task. Write at least {active.wordMin} words.
          </p>
        </div>
      </div>

      <main className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-6 lg:grid lg:grid-cols-2 lg:gap-8 lg:overflow-hidden">
        <section
          aria-label={`${partLabel(active)} question`}
          className="exam-scroll min-w-0 pb-6 pr-1 leading-[1.65] lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-[color:var(--cd-line)] lg:pr-6"
          style={{ fontSize: `${textSize}px` }}
        >
          <div className="grid gap-3">
            {promptParagraphs.map((paragraph, index) => (
              <p key={index} className="whitespace-pre-line">
                {paragraph}
              </p>
            ))}
          </div>
          {active.imageUrl ? (
            <figure className="mt-5 grid max-w-[760px] gap-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.imageUrl}
                alt={`${active.title} task visual`}
                className="w-full object-contain"
              />
              <button
                type="button"
                onClick={() => setImageZoom(active.imageUrl)}
                className="inline-flex min-h-9 items-center gap-1.5 justify-self-end border border-[color:var(--cd-line)] bg-[var(--cd-bg)] px-2.5 text-xs font-bold hover:bg-[var(--cd-soft)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)]"
              >
                <PrepNovaIcon name="fullscreen" className="h-4 w-4" />
                Zoom
              </button>
            </figure>
          ) : null}
        </section>

        <section className="flex min-w-0 flex-col gap-2 lg:min-h-0">
          <label htmlFor="mock-writing-response" className="sr-only">
            Your response to {partLabel(active)}
          </label>
          <textarea
            key={active.id}
            id="mock-writing-response"
            className="min-h-[50svh] flex-1 resize-none border border-[color:var(--cd-input-line)] bg-[var(--cd-bg)] px-3 py-2.5 leading-[1.6] text-[color:var(--cd-ink)] outline-none focus:border-[color:var(--cd-focus)] focus:shadow-[0_0_0_1px_var(--cd-focus)] read-only:bg-[var(--cd-soft)] lg:min-h-0"
            style={{ fontSize: `${textSize}px` }}
            value={activeContent}
            readOnly={isPending || timeUp || activeSubmitted}
            onChange={(event) => updateContent(event.target.value)}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
          />
          <div className="flex items-center justify-between gap-2 text-[15px]">
            <span className="text-xs text-[color:var(--cd-muted)]">
              {activeSubmitted ? "Submitted" : null}
            </span>
            <span className="tabular-nums">Words: {activeWords}</span>
          </div>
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
            {tasks.map((task) => {
              const current = task.id === active.id;
              return (
                <button
                  key={task.id}
                  type="button"
                  aria-current={current ? "step" : undefined}
                  onClick={() => setActiveId(task.id)}
                  className={`flex min-h-14 flex-1 items-center justify-center gap-3 border-r border-[color:var(--cd-line)] px-4 text-[15px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--cd-focus)] ${
                    current
                      ? "border-t-[3px] border-t-[color:var(--cd-ink)] bg-[var(--cd-bg)] font-bold"
                      : "bg-[var(--cd-soft)] text-[color:var(--cd-muted)]"
                  }`}
                >
                  <span>{partLabel(task)}</span>
                  <span className="text-sm font-normal tabular-nums text-[color:var(--cd-muted)]">
                    {submitted[task.id]
                      ? "submitted"
                      : `${countWords(contents[task.id] ?? "")} words`}
                  </span>
                </button>
              );
            })}
          </nav>
          <span className="hidden max-w-[240px] items-center px-4 text-[11px] leading-4 text-[color:var(--cd-muted)] xl:flex">
            {usage.remaining >= pendingTasks.length
              ? `Feedback uses ${pendingTasks.length} of your ${usage.remaining} AI checks`
              : `Only ${usage.remaining} AI check${usage.remaining === 1 ? "" : "s"} left: some feedback will wait`}
          </span>
          <button
            type="button"
            disabled={isPending || !pendingTasks.length}
            aria-busy={isPending}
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

      {imageZoom ? (
        <div
          className="fixed inset-0 z-[80] grid place-items-center bg-foreground/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged task visual"
          onMouseDown={(event) =>
            event.target === event.currentTarget && setImageZoom(null)
          }
        >
          <div className="relative grid max-h-[92svh] w-full max-w-6xl place-items-center overflow-auto rounded-2xl bg-surface p-4 sm:p-6">
            <button
              type="button"
              autoFocus
              onClick={() => setImageZoom(null)}
              className="absolute right-3 top-3 grid h-11 w-11 place-items-center rounded-xl border border-border bg-surface text-foreground"
              aria-label="Close enlarged task visual"
            >
              <PrepNovaIcon name="close" className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imageZoom} alt="" className="max-h-[82svh] max-w-full object-contain" />
          </div>
        </div>
      ) : null}

      <SimpleDialog
        open={submitDialogOpen}
        title="Submit both tasks?"
        description={`${submitSummary}. After submitting you cannot change your responses.`}
        cancelLabel="Keep writing"
        confirmLabel="Submit"
        onCancel={() => setSubmitDialogOpen(false)}
        onConfirm={() => {
          setSubmitDialogOpen(false);
          submitAll();
        }}
      />
      <SimpleDialog
        open={timeUp && !isPending && !exitDialogOpen && pendingTasks.length > 0}
        title="Time is up"
        description={
          shortNow.length
            ? `The ${durationMinutes} minutes are over. ${shortNow.map(partLabel).join(" and ")} has fewer than ${MIN_WORDS_TO_MARK} words, so the test cannot be marked. Restart the timer to try again.`
            : `The ${durationMinutes} minutes are over. Submit both responses to get your estimated band.`
        }
        cancelLabel={shortNow.length ? "Exit" : "Restart timer"}
        confirmLabel={shortNow.length ? "Restart timer" : "Submit"}
        onCancel={shortNow.length ? () => setExitDialogOpen(true) : restartTimer}
        onConfirm={shortNow.length ? restartTimer : submitAll}
      />
      <ExitAttemptDialog
        open={exitDialogOpen}
        saving={isPending}
        saveFailed={message?.tone === "error"}
        saveMessage={message?.tone === "error" ? message.text : null}
        onClose={() => setExitDialogOpen(false)}
        onSaveAndExit={saveAndExit}
        onExitWithoutSaving={() => router.push(EXIT_HREF)}
      />
    </div>,
    document.body,
  );
}

function SimpleDialog({
  open,
  title,
  description,
  cancelLabel,
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[80] grid place-items-end bg-foreground/45 sm:place-items-center sm:p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="safe-bottom w-full max-w-lg rounded-t-2xl border border-border bg-surface p-5 shadow-[0_24px_64px_rgba(16,24,40,0.24)] sm:rounded-2xl sm:p-6"
      >
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {description}
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" autoFocus onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button type="button" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

function partLabel(task: { taskType: "TASK_1" | "TASK_2" }) {
  return task.taskType === "TASK_1" ? "Part 1" : "Part 2";
}

function subscribeToNothing() {
  return () => {};
}

function countWords(value: string) {
  return value.trim().split(/\s+/).filter(Boolean).length;
}

function formatTime(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${rest.toString().padStart(2, "0")}`;
}

function timeLeftLabel(seconds: number) {
  if (seconds <= 0) return "Time is up";
  if (seconds < 60) return `${seconds} seconds left`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} left`;
}
