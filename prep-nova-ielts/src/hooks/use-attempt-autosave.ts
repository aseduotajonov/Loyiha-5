"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AttemptSavePhase = "idle" | "queued" | "saving" | "saved" | "offline" | "error";

type UseAttemptAutosaveOptions<TPayload extends object> = {
  endpoint: string;
  updateEndpoint?: string;
  initialAttemptId: string | null;
  payload: TPayload;
  enabled?: boolean;
  timeoutMs?: number;
};

type SaveOptions = {
  force?: boolean;
};

export function useAttemptAutosave<TPayload extends object>({
  endpoint,
  updateEndpoint,
  initialAttemptId,
  payload,
  enabled = true,
  timeoutMs = 15_000,
}: UseAttemptAutosaveOptions<TPayload>) {
  const payloadRef = useRef(payload);
  const attemptIdRef = useRef(initialAttemptId);
  const pendingChangesRef = useRef(false);
  const onlineRef = useRef(true);
  const inFlightRef = useRef<Promise<boolean> | null>(null);
  const lastSavedAtRef = useRef<string | null>(null);
  const [attemptId, setAttemptId] = useState(initialAttemptId);
  const [phase, setPhase] = useState<AttemptSavePhase>("idle");
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    payloadRef.current = payload;
  }, [payload]);

  const markChangesQueued = useCallback(() => {
    if (!enabled) return;
    pendingChangesRef.current = true;
    setPhase((current) => {
      if (!onlineRef.current) return "offline";
      return current === "saving" ? current : "queued";
    });
  }, [enabled]);

  const save = useCallback(
    async ({ force = false }: SaveOptions = {}) => {
      if (!enabled) return true;
      if (force) pendingChangesRef.current = true;
      if (!pendingChangesRef.current) return true;

      if (!onlineRef.current || (typeof navigator !== "undefined" && !navigator.onLine)) {
        onlineRef.current = false;
        setPhase("offline");
        return false;
      }

      if (inFlightRef.current) return inFlightRef.current;

      const operation = (async () => {
        while (pendingChangesRef.current) {
          if (!onlineRef.current || !navigator.onLine) {
            setPhase("offline");
            return false;
          }

          pendingChangesRef.current = false;
          setPhase("saving");
          setSaveError(null);

          try {
            const currentAttemptId = attemptIdRef.current;
            const requestEndpoint =
              currentAttemptId && updateEndpoint
                ? updateEndpoint.replace("{attemptId}", encodeURIComponent(currentAttemptId))
                : endpoint;
            const controller = new AbortController();
            const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
            let response: Response;
            try {
              response = await fetch(requestEndpoint, {
                method: currentAttemptId && updateEndpoint ? "PATCH" : "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ...payloadRef.current,
                  attemptId: currentAttemptId,
                }),
                signal: controller.signal,
              });
            } finally {
              window.clearTimeout(timeout);
            }
            const body = (await response.json().catch(() => null)) as {
              attemptId?: string;
              error?: string;
            } | null;

            if (!response.ok || !body?.attemptId) {
              pendingChangesRef.current = true;
              setSaveError(body?.error ?? "The server could not save your changes.");
              setPhase("error");
              return false;
            }

            attemptIdRef.current = body.attemptId;
            setAttemptId(body.attemptId);
            const savedAt = new Date().toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            });
            lastSavedAtRef.current = savedAt;
            setLastSavedAt(savedAt);
            setPhase("saved");
          } catch (error) {
            pendingChangesRef.current = true;
            const offline = !navigator.onLine;
            onlineRef.current = !offline;
            setSaveError(
              offline
                ? null
                : error instanceof DOMException && error.name === "AbortError"
                  ? "Saving took too long. Check your connection and retry."
                  : "A network error interrupted autosave.",
            );
            setPhase(offline ? "offline" : "error");
            return false;
          }
        }

        return true;
      })();

      inFlightRef.current = operation;
      try {
        return await operation;
      } finally {
        if (inFlightRef.current === operation) inFlightRef.current = null;
      }
    },
    [enabled, endpoint, timeoutMs, updateEndpoint],
  );

  useEffect(() => {
    function handleOffline() {
      onlineRef.current = false;
      setPhase("offline");
    }

    function handleOnline() {
      onlineRef.current = true;
      setPhase(lastSavedAtRef.current ? "saved" : "idle");
      if (pendingChangesRef.current) void save();
    }

    onlineRef.current = navigator.onLine;
    const offlineStatusTimer = !navigator.onLine
      ? window.setTimeout(() => setPhase("offline"), 0)
      : null;
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      if (offlineStatusTimer !== null) window.clearTimeout(offlineStatusTimer);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [save]);

  const getAttemptId = useCallback(() => attemptIdRef.current, []);

  return {
    attemptId,
    phase,
    lastSavedAt,
    saveError,
    markChangesQueued,
    save,
    getAttemptId,
  };
}
