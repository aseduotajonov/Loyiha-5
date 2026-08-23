"use client";

import { ErrorState } from "@/components/ui/error-state";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-6xl items-center justify-center px-4">
      <ErrorState
        title="Something went wrong"
        description={`PrepNova could not load this page. Your saved work is not removed. Try again.${error.digest ? ` Reference: ${error.digest}` : ""}`}
        actionLabel="Try again"
        onAction={reset}
      />
    </div>
  );
}
