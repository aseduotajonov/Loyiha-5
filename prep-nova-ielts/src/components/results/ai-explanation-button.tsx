"use client";

import { useState, useTransition } from "react";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";

type AiExplanationButtonProps = {
  attemptId: string;
  questionId: string;
  fallbackExplanation: string;
};

export function AiExplanationButton({
  attemptId,
  questionId,
  fallbackExplanation,
}: AiExplanationButtonProps) {
  const [explanation, setExplanation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function explain() {
    startTransition(async () => {
      setError(null);
      const response = await fetch("/api/review/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId, questionId }),
      });
      const body = (await response.json().catch(() => null)) as {
        explanation?: string;
        error?: string;
      } | null;

      if (!response.ok || !body?.explanation) {
        setError(body?.error ?? "Unable to explain this mistake.");
        setExplanation(fallbackExplanation);
        return;
      }

      setExplanation(body.explanation);
    });
  }

  return (
    <div className="grid gap-2">
      <Button
        type="button"
        variant="outline"
        className="w-fit"
        disabled={isPending}
        onClick={explain}
      >
        <Sparkles className="h-4 w-4" aria-hidden="true" />
        {isPending ? "Explaining..." : "Explain with AI"}
      </Button>
      {explanation ? (
        <div className="rounded-md border border-border bg-muted/40 p-4 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">Explanation: </span>
          {explanation}
        </div>
      ) : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
