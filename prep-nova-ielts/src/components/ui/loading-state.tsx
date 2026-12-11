import { cn } from "@/lib/utils";

type LoadingStateProps = {
  title?: string;
  description?: string;
  className?: string;
};

export function LoadingState({
  title = "Loading",
  description,
  className,
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        "pn-loading-enter flex flex-col items-center gap-4 text-center",
        className,
      )}
      role="status"
      aria-live="polite"
    >
      <span className="pn-spinner" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold text-foreground">{title}</p>
        {description ? (
          <p className="max-w-sm text-sm text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      <span className="sr-only">Please wait.</span>
    </div>
  );
}
