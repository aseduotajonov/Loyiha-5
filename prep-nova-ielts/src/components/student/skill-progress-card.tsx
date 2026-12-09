import type { SkillProgress } from "@/lib/student-dashboard";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBand } from "@/lib/format";

type SkillProgressCardProps = {
  progress: SkillProgress;
};

export function SkillProgressCard({ progress }: SkillProgressCardProps) {
  const value = progress.accuracy ?? 0;
  const accent = skillAccents[progress.skill];

  return (
    <Card className={`h-full overflow-hidden border-border border-t-4 ${accent.border}`}>
      <CardHeader className="gap-2">
        <div className="flex items-center justify-between gap-3">
          <CardTitle>{progress.label}</CardTitle>
          <span className={`h-2.5 w-2.5 rounded-full ${accent.dot}`} aria-hidden="true" />
        </div>
        <CardDescription>
          {progress.answered
            ? `${progress.correct}/${progress.answered} scored answers`
            : "No scored answers yet"}
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex items-end justify-between gap-3">
          <p className="text-3xl font-semibold tracking-tight text-foreground">
            {progress.accuracy == null ? "No data" : `${progress.accuracy}%`}
          </p>
          <p className={`rounded-full px-3 py-1 text-sm font-semibold ${accent.badge}`}>
            Band {formatBand(progress.latestBand)}
          </p>
        </div>
        <div
          className="h-2.5 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-label={`${progress.label} scored-answer accuracy`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress.accuracy ?? undefined}
          aria-valuetext={
            progress.accuracy == null ? "No scored answers yet" : `${progress.accuracy} percent`
          }
        >
          <div className={`h-full rounded-full ${accent.dot}`} style={{ width: `${value}%` }} />
        </div>
      </CardContent>
    </Card>
  );
}

const skillAccents = {
  LISTENING: {
    border: "border-t-listening",
    dot: "bg-listening",
    badge: "bg-listening-subtle text-listening-strong",
  },
  READING: {
    border: "border-t-reading",
    dot: "bg-reading",
    badge: "bg-reading-subtle text-reading-strong",
  },
  WRITING: {
    border: "border-t-writing",
    dot: "bg-writing",
    badge: "bg-writing-subtle text-writing-strong",
  },
  SPEAKING: {
    border: "border-t-speaking",
    dot: "bg-speaking",
    badge: "bg-speaking-subtle text-speaking-strong",
  },
} as const;
