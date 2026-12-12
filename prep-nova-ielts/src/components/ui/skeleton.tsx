import { cn } from "@/lib/utils";

type SkeletonProps = {
  className?: string;
  /** "block" is a plain shimmering bar; "card" keeps the card surface. */
  variant?: "block" | "card";
};

export function Skeleton({ className, variant = "block" }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        variant === "card"
          ? "pn-skeleton-card surface-card rounded-3xl border border-border bg-card"
          : "pn-skeleton rounded-lg",
        className,
      )}
    />
  );
}
