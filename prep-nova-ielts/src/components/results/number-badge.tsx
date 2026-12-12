import type { AnswerStatus } from "@/lib/attempt-analysis";

export function NumberBadge({
  number,
  status,
  active = false,
}: {
  number: number;
  status: AnswerStatus;
  active?: boolean;
}) {
  const tone = {
    CORRECT: "border-success/30 bg-success-subtle text-success",
    INCORRECT: "border-destructive/30 bg-destructive/10 text-destructive",
    SKIPPED: "border-border bg-surface/70 text-muted-foreground",
  }[status];
  return (
    <span
      className={`grid h-9 w-9 place-items-center rounded-lg border text-sm font-bold tabular-nums ${tone} ${
        active ? "ring-2 ring-primary ring-offset-2" : ""
      }`}
    >
      {number}
    </span>
  );
}
