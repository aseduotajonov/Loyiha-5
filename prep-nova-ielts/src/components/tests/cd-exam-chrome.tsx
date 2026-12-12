"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { ThemeToggle } from "@/components/theme/theme-toggle";

/*
 * Shared frame for the computer-delivered IELTS look (Listening, Reading):
 * a full screen with a plain top bar and timer, a grey part banner and a
 * bottom bar that lists the parts and their question numbers. Colours come
 * from the .cd-exam palette in src/app/cd-exam.css (light and night mode).
 */

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--cd-focus)]";

function subscribeToNothing() {
  return () => {};
}

export function CdExamScreen({
  inline = false,
  children,
}: {
  /** Render in place (admin preview) instead of covering the whole window. */
  inline?: boolean;
  children: ReactNode;
}) {
  const isClient = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const frame = (
    <div
      className={`cd-exam flex flex-col bg-[var(--cd-bg)] text-[color:var(--cd-ink)] ${
        inline ? "relative h-svh" : "fixed inset-0 z-[70]"
      }`}
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      {children}
    </div>
  );
  if (inline) return frame;
  if (!isClient) return null;
  return createPortal(frame, document.body);
}

export function cdTimeLeftLabel(seconds: number) {
  if (seconds <= 0) return "Time is up";
  if (seconds < 60) return `${seconds} seconds left`;
  const minutes = Math.ceil(seconds / 60);
  return `${minutes} minute${minutes === 1 ? "" : "s"} left`;
}

export function CdExamHeader({
  skill,
  title,
  secondsRemaining,
  status,
  textSize,
  onTextSize,
  onExit,
}: {
  skill: string;
  title: string;
  secondsRemaining: number;
  status?: ReactNode;
  textSize: number;
  onTextSize: (size: number) => void;
  onExit: () => void;
}) {
  const [timerHidden, setTimerHidden] = useState(false);
  return (
    <header className="shrink-0 border-b border-[color:var(--cd-line)] bg-[var(--cd-bg)]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-4">
          <span className="select-none whitespace-nowrap text-[17px] font-bold leading-none">
            IELTS {skill}
          </span>
          <span className="hidden min-w-0 truncate text-sm text-[color:var(--cd-muted)] md:inline">
            {title}
          </span>
        </div>
        <button
          type="button"
          role="timer"
          aria-label={`${cdTimeLeftLabel(secondsRemaining)}. Select to ${timerHidden ? "show" : "hide"} the timer.`}
          onClick={() => setTimerHidden((value) => !value)}
          className={`inline-flex min-h-9 items-center gap-2 rounded px-3 text-[15px] font-bold tabular-nums ${focusRing} ${
            secondsRemaining <= 300 && !timerHidden
              ? "text-[color:var(--cd-danger)]"
              : "text-[color:var(--cd-ink)]"
          }`}
        >
          <PrepNovaIcon name="timer" className="h-4 w-4" />
          {timerHidden ? "Show time" : cdTimeLeftLabel(secondsRemaining)}
        </button>
        <div className="flex items-center justify-end gap-1.5 text-[color:var(--cd-muted)]">
          {status ? (
            <span className="hidden text-xs lg:inline-flex">{status}</span>
          ) : null}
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
                onClick={() => onTextSize(size)}
                className={`grid h-8 w-8 place-items-center font-bold ${focusRing} ${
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
            onClick={onExit}
            aria-label="Save and exit"
            className={`inline-flex min-h-9 items-center gap-1.5 px-2 text-sm font-semibold hover:bg-[var(--cd-soft)] ${focusRing}`}
          >
            <PrepNovaIcon name="close" className="h-5 w-5" />
            <span className="hidden sm:inline">Exit</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function CdPartBanner({
  part,
  children,
}: {
  part: string;
  children: ReactNode;
}) {
  return (
    <div className="shrink-0 px-4 pt-3 sm:px-6">
      <div className="border border-[color:var(--cd-line)] bg-[var(--cd-part-bg)] px-4 py-2.5">
        <p className="text-[15px] font-bold">{part}</p>
        <p className="mt-0.5 text-[15px]">{children}</p>
      </div>
    </div>
  );
}

export type CdNavPart = {
  key: string;
  label: string;
  questions: {
    index: number;
    number: number;
    answered: boolean;
    marked: boolean;
  }[];
};

export function CdExamFooter({
  parts,
  currentIndex,
  totalQuestions,
  marked,
  reviewDisabled,
  submitting,
  onJump,
  onToggleReview,
  onSubmit,
}: {
  parts: CdNavPart[];
  currentIndex: number;
  totalQuestions: number;
  marked: boolean;
  reviewDisabled: boolean;
  submitting: boolean;
  onJump: (index: number) => void;
  onToggleReview: () => void;
  onSubmit: () => void;
}) {
  const arrowClass = `grid h-10 w-10 place-items-center bg-[var(--cd-ink)] text-[color:var(--cd-on-ink)] hover:bg-[var(--cd-ink-hover)] disabled:opacity-35 ${focusRing}`;
  return (
    <footer className="safe-bottom shrink-0 border-t border-[color:var(--cd-line)] bg-[var(--cd-bg)]">
      <div className="flex items-center justify-end gap-2 border-b border-[color:var(--cd-line)] px-4 py-1.5 sm:px-6">
        <label className="mr-auto inline-flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold">
          <input
            type="checkbox"
            checked={marked}
            disabled={reviewDisabled}
            onChange={onToggleReview}
            className="h-4 w-4 accent-[var(--cd-ink)]"
          />
          Review
        </label>
        <button
          type="button"
          aria-label="Previous question"
          disabled={currentIndex <= 0}
          onClick={() => onJump(currentIndex - 1)}
          className={arrowClass}
        >
          <PrepNovaIcon name="chevron-right" className="h-5 w-5 rotate-180" />
        </button>
        <button
          type="button"
          aria-label="Next question"
          disabled={currentIndex >= totalQuestions - 1}
          onClick={() => onJump(currentIndex + 1)}
          className={arrowClass}
        >
          <PrepNovaIcon name="chevron-right" className="h-5 w-5" />
        </button>
      </div>
      <div className="flex items-stretch">
        <nav
          aria-label="Parts and questions"
          className="exam-scroll flex min-w-0 flex-1 overflow-x-auto"
        >
          {parts.map((part) => {
            const active = part.questions.some(
              (question) => question.index === currentIndex,
            );
            const done = part.questions.filter(
              (question) => question.answered,
            ).length;
            if (!active) {
              return (
                <button
                  key={part.key}
                  type="button"
                  onClick={() => onJump(part.questions[0]?.index ?? 0)}
                  className={`flex min-h-14 shrink-0 items-center gap-3 border-r border-[color:var(--cd-line)] bg-[var(--cd-soft)] px-4 text-[15px] text-[color:var(--cd-muted)] hover:text-[color:var(--cd-ink)] ${focusRing}`}
                  aria-label={`${part.label}, ${done} of ${part.questions.length} answered`}
                >
                  <span className="font-semibold">{part.label}</span>
                  <span className="text-sm tabular-nums">
                    {done} of {part.questions.length}
                  </span>
                </button>
              );
            }
            return (
              <div
                key={part.key}
                className="flex min-h-14 shrink-0 items-center gap-3 border-r border-t-[3px] border-r-[color:var(--cd-line)] border-t-[color:var(--cd-ink)] px-4"
              >
                <span className="whitespace-nowrap text-[15px] font-bold">
                  {part.label}
                </span>
                <div className="flex items-center gap-1">
                  {part.questions.map((question) => {
                    const current = question.index === currentIndex;
                    return (
                      <button
                        key={question.index}
                        type="button"
                        onClick={() => onJump(question.index)}
                        aria-current={current ? "step" : undefined}
                        aria-label={`Question ${question.number}${question.answered ? ", answered" : ""}${question.marked ? ", marked for review" : ""}`}
                        className={`relative grid h-8 min-w-8 place-items-center px-1 text-sm tabular-nums ${focusRing} ${
                          current
                            ? "border-2 border-[color:var(--cd-focus)] font-bold"
                            : "border border-transparent hover:border-[color:var(--cd-line)]"
                        } ${
                          question.answered
                            ? "underline decoration-2 underline-offset-4"
                            : ""
                        } ${question.marked ? "rounded-full bg-[var(--cd-warn-bg)] ring-1 ring-[color:var(--cd-warn-line)]" : ""}`}
                      >
                        {question.number}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        <button
          type="button"
          disabled={submitting}
          aria-busy={submitting}
          onClick={onSubmit}
          className={`m-2 inline-flex min-h-10 shrink-0 items-center gap-2 bg-[var(--cd-ink)] px-4 text-sm font-bold text-[color:var(--cd-on-ink)] hover:bg-[var(--cd-ink-hover)] disabled:opacity-60 ${focusRing}`}
        >
          {submitting ? (
            <PrepNovaIcon name="refresh" className="h-4 w-4 animate-spin" />
          ) : (
            <PrepNovaIcon name="check" className="h-5 w-5" />
          )}
          <span>{submitting ? "Submitting..." : "Submit"}</span>
        </button>
      </div>
    </footer>
  );
}
