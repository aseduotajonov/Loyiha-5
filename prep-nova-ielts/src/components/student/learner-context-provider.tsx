"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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

// Survives the provider remounting when AppChrome switches between the
// learner, exam and onboarding layouts, so the sidebar and header do not
// fall back to skeletons on every such navigation. Sign-out reloads the page,
// which clears it.
let cachedData: LearnerContextData | null = null;

export function LearnerContextProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<LearnerContextData | null>(cachedData);
  // "loading" means there is nothing to show yet. A refresh with data already
  // on screen revalidates quietly instead of flashing placeholders.
  const [loading, setLoading] = useState(cachedData === null);
  const [error, setError] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/learner-context", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const next = (await response.json()) as LearnerContextData;
        cachedData = next;
        setData(next);
        setError(false);
      })
      .catch((fetchError: unknown) => {
        if ((fetchError as { name?: string })?.name === "AbortError") return;
        // Keep showing the last good data; only report an error without any.
        if (!cachedData) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [version]);

  useEffect(() => {
    const refresh = () => setVersion((value) => value + 1);
    window.addEventListener("prepnova:learner-context-refresh", refresh);
    return () =>
      window.removeEventListener("prepnova:learner-context-refresh", refresh);
  }, []);

  const value = useMemo(
    () => ({
      data,
      loading,
      error,
      refresh: () => setVersion((current) => current + 1),
    }),
    [data, error, loading],
  );

  return (
    <LearnerContext.Provider value={value}>{children}</LearnerContext.Provider>
  );
}

export function useLearnerContext() {
  return useContext(LearnerContext);
}
