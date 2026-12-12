import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex min-h-6 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold leading-none",
  {
    variants: {
      variant: {
        neutral: "border-transparent bg-muted text-muted-foreground",
        listening: "border-listening/15 bg-listening-subtle text-listening-strong",
        reading: "border-reading/15 bg-reading-subtle text-reading-strong",
        writing: "border-writing/15 bg-writing-subtle text-writing-strong",
        speaking: "border-speaking/15 bg-speaking-subtle text-speaking-strong",
        mock: "border-[#6548e8]/15 bg-[#eee9ff]/85 text-[#6548e8] dark:border-[#a78bfa]/25 dark:bg-[#8b5cf6]/15 dark:text-[#c4b5fd]",
        success: "border-success/15 bg-success-subtle text-success",
        warning: "border-warning/15 bg-warning-subtle text-warning",
        danger: "border-destructive/15 bg-destructive-subtle text-destructive",
        info: "border-information/15 bg-information-subtle text-information",
        premium: "border-[#7c3aed]/15 bg-[#f3e8ff] text-[#6d28d9] dark:border-[#a78bfa]/25 dark:bg-[#7c3aed]/20 dark:text-[#d8b4fe]",
      },
    },
    defaultVariants: { variant: "neutral" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { badgeVariants };
