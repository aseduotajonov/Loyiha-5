"use client";

import { useEffect, useRef, useState } from "react";

export function normalizeAttemptSeconds(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(Math.floor(value), 0);
}

export function getRemainingAttemptSeconds(deadlineMs: number, nowMs: number) {
  return Math.max(Math.ceil((deadlineMs - nowMs) / 1_000), 0);
}

export function useAttemptCountdown(initialSeconds: number, active = true) {
  const normalizedInitialSeconds = normalizeAttemptSeconds(initialSeconds);
  const [secondsRemaining, setSecondsRemaining] = useState(normalizedInitialSeconds);
  const deadlineRef = useRef<number | null>(null);
  const secondsRef = useRef(normalizedInitialSeconds);

  useEffect(() => {
    secondsRef.current = secondsRemaining;
  }, [secondsRemaining]);

  useEffect(() => {
    if (!active || secondsRef.current <= 0) {
      deadlineRef.current = null;
      return;
    }

    const deadline = Date.now() + secondsRef.current * 1_000;
    deadlineRef.current = deadline;

    function updateRemainingTime() {
      if (deadlineRef.current == null) return;
      const next = getRemainingAttemptSeconds(deadlineRef.current, Date.now());
      secondsRef.current = next;
      setSecondsRemaining((current) => (current === next ? current : next));
    }

    const interval = window.setInterval(updateRemainingTime, 500);
    function handleVisibilityChange() {
      if (!document.hidden) updateRemainingTime();
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("focus", updateRemainingTime);
    updateRemainingTime();

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("focus", updateRemainingTime);
    };
  }, [active]);

  return secondsRemaining;
}
