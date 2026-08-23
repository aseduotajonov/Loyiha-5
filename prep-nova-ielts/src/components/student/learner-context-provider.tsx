"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LearnerContextData } from "@/lib/learner-context";

type LearnerContextValue = {
  data: LearnerContextData | null;
  loading: boolean;
  error: boolean;
  refresh: () => void;
};

const LearnerContext = createContext<LearnerContextValue>({
  data: null,
  loading: true,
  error: false,
  refresh: () => undefined,
});

export function LearnerContextProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LearnerContextData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/learner-context", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setData((await response.json()) as LearnerContextData);
      })
      .catch((fetchError: unknown) => {
        if ((fetchError as { name?: string })?.name !== "AbortError") setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [version]);

  useEffect(() => {
    const refresh = () => {
      setLoading(true);
      setError(false);
      setVersion((value) => value + 1);
    };
    window.addEventListener("prepnova:learner-context-refresh", refresh);
    return () => window.removeEventListener("prepnova:learner-context-refresh", refresh);
  }, []);

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      refresh: () => {
        setLoading(true);
        setError(false);
        setVersion((current) => current + 1);
      },
    }),
    [data, error, loading],
  );

  return <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>;
}

export function useLearnerContext() {
  return useContext(LearnerContext);
}
