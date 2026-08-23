"use client";

import { AlertCircle, CheckCircle2, CloudOff, Loader2, RefreshCw, Save } from "lucide-react";
import type { AttemptSavePhase } from "@/hooks/use-attempt-autosave";

type AttemptSaveStatusProps = {
  phase: AttemptSavePhase;
  lastSavedAt: string | null;
  error: string | null;
  onRetry: () => void;
};

export function AttemptSaveStatus({ phase, lastSavedAt, error, onRetry }: AttemptSaveStatusProps) {
  const content = getSaveStatusContent(phase, lastSavedAt);
  const Icon = content.icon;

  return (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="inline-flex flex-wrap items-center gap-1.5 font-medium text-foreground"
    >
      <Icon className={`h-4 w-4 ${phase === "saving" ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{content.label}</span>
      {phase === "error" ? (
        <button
          type="button"
          className="inline-flex min-h-6 items-center gap-1 rounded-sm px-1 text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={onRetry}
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Retry
        </button>
      ) : null}
      {error ? <span className="sr-only">{error}</span> : null}
    </span>
  );
}

function getSaveStatusContent(phase: AttemptSavePhase, lastSavedAt: string | null) {
  switch (phase) {
    case "queued":
      return { label: "Changes queued", icon: Save };
    case "saving":
      return { label: "Saving...", icon: Loader2 };
    case "saved":
      return {
        label: lastSavedAt ? `Saved at ${lastSavedAt}` : "Saved",
        icon: CheckCircle2,
      };
    case "offline":
      return { label: "Offline - changes queued", icon: CloudOff };
    case "error":
      return { label: "Save failed", icon: AlertCircle };
    default:
      return { label: "Autosave ready", icon: Save };
  }
}
