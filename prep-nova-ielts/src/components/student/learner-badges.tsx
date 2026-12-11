import {
  BadgeCheck,
  BookOpen,
  CircleCheck,
  CircleDashed,
  Clock3,
  Headphones,
  LockKeyhole,
  Mic,
  PenLine,
  Target,
} from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type LearnerSkill = "Listening" | "Reading" | "Writing" | "Speaking" | "All skills";
export type LearnerStatus =
  "not-started" | "in-progress" | "completed" | "evaluated" | "pending" | "locked";
export type LearnerEntitlement = "Free" | "Premium" | "Locked";

const skillPresentation = {
  Listening: { icon: Headphones, variant: "listening" as const, label: "Listening" },
  Reading: { icon: BookOpen, variant: "reading" as const, label: "Reading" },
  Writing: { icon: PenLine, variant: "writing" as const, label: "Writing" },
  Speaking: { icon: Mic, variant: "speaking" as const, label: "Speaking" },
  "All skills": { icon: Target, variant: "mock" as const, label: "Full Mock" },
};

const statusPresentation = {
  "not-started": { icon: CircleDashed, variant: "neutral" as const, label: "Not started" },
  "in-progress": { icon: Clock3, variant: "info" as const, label: "In progress" },
  completed: { icon: CircleCheck, variant: "success" as const, label: "Completed" },
  evaluated: { icon: BadgeCheck, variant: "success" as const, label: "Evaluated" },
  pending: { icon: Clock3, variant: "warning" as const, label: "Pending" },
  locked: { icon: LockKeyhole, variant: "premium" as const, label: "Locked" },
};

type LearnerBadgeProps = Omit<BadgeProps, "variant" | "children">;

export function SkillBadge({
  skill,
  className,
  ...props
}: LearnerBadgeProps & { skill: LearnerSkill }) {
  const presentation = skillPresentation[skill];
  const Icon = presentation.icon;
  return (
    <Badge variant={presentation.variant} className={className} {...props}>
      <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      {presentation.label}
    </Badge>
  );
}

export function DifficultyBadge({
  difficulty,
  className,
  ...props
}: LearnerBadgeProps & { difficulty: string }) {
  return (
    <Badge
      variant="neutral"
      className={cn("border-border/70 bg-surface/55 text-muted-foreground", className)}
      {...props}
    >
      {difficulty}
    </Badge>
  );
}

export function StatusBadge({
  status,
  className,
  ...props
}: LearnerBadgeProps & { status: LearnerStatus }) {
  const presentation = statusPresentation[status];
  const Icon = presentation.icon;
  return (
    <Badge variant={presentation.variant} className={className} {...props}>
      <Icon className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      {presentation.label}
    </Badge>
  );
}

export function EntitlementBadge({
  entitlement,
  className,
  ...props
}: LearnerBadgeProps & { entitlement: LearnerEntitlement }) {
  const variant = entitlement === "Free" ? "info" : "premium";
  return (
    <Badge variant={variant} className={className} {...props}>
      {entitlement === "Locked" ? (
        <LockKeyhole className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      ) : null}
      {entitlement}
    </Badge>
  );
}
