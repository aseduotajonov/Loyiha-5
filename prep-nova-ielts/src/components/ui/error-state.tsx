import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ErrorStateProps = {
  title?: string;
  description?: string;
  actionLabel?: string;
  action?: ReactNode;
  onAction?: () => void;
  className?: string;
};

export function ErrorState({
  title = "Unable to load",
  description = "Please try again.",
  actionLabel,
  action,
  onAction,
  className,
}: ErrorStateProps) {
  return (
    <div
      className={cn(
        "state-panel glass-panel flex max-w-2xl flex-col items-center gap-4 rounded-[22px] border p-7 text-center",
        className,
      )}
    >
      <div className="skill-icon-tile flex h-12 w-12 items-center justify-center rounded-xl bg-destructive-subtle text-destructive">
        <AlertTriangle className="h-6 w-6" aria-hidden="true" />
      </div>
      <div className="space-y-2">
        <h2 className="text-xl font-semibold text-foreground">{title}</h2>
        <p className="text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action}
      {!action && actionLabel && onAction ? (
        <Button onClick={onAction}>{actionLabel}</Button>
      ) : null}
    </div>
  );
}
