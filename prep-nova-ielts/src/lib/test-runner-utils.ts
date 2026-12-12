import { useState, useEffect } from "react";

export function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function isAnswered(
  answer:
    { value?: string | null; selectedOptionId?: string | null } | undefined,
): boolean {
  return Boolean(answer?.selectedOptionId || answer?.value?.trim());
}

/** 1-based position of a question in the runner's flat question list. */
export function getQuestionNumber(
  questions: { id: string }[],
  questionId: string,
) {
  return questions.findIndex((question) => question.id === questionId) + 1;
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  function toggleFullscreen() {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }

  return { isFullscreen, toggleFullscreen };
}

/**
 * Manages the "expanded width" (full-width) toggle for test runners.
 * When expanding, automatically collapses the sidebar so the runner
 * fills the screen. Restores the previous sidebar state on collapse.
 * Persists via sessionStorage so the user's preference is kept within
 * the same exam session tab.
 */
const EXPANDED_KEY = "prepnova:runner-expanded";
const SIDEBAR_STORAGE_KEY = "prepnova:sidebar-collapsed";
const SIDEBAR_CHANGE_EVENT = "prepnova:sidebar-change";

export function useRunnerExpanded() {
  const [expanded, setExpanded] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return sessionStorage.getItem(EXPANDED_KEY) === "true";
  });

  function toggleExpanded() {
    setExpanded((prev) => {
      const next = !prev;
      sessionStorage.setItem(EXPANDED_KEY, String(next));
      // Auto-collapse sidebar when expanding, restore when collapsing
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      window.dispatchEvent(new Event(SIDEBAR_CHANGE_EVENT));
      return next;
    });
  }

  return { expanded, toggleExpanded };
}
