import Link from "next/link";
import { ArrowLeft, Download, RotateCcw, Target } from "lucide-react";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type MockResultViewProps = {
  title: string;
  modeLabel: string;
  result: {
    attemptId: string;
    bandScore: number | null;
    listeningScore: number | null;
    readingScore: number | null;
    writingScore: number | null;
    speakingScore: number | null;
    totalScore: number | null;
    summary: string | null;
    strongAreas: string[];
    weakAreas: string[];
    recommendations: string[];
  };
  retakeHref: string;
  dashboardHref?: string;
  downloadHref?: string;
  showUpgradeCta?: boolean;
};

export function MockResultView({
  title,
  modeLabel,
  result,
  retakeHref,
  dashboardHref = "/dashboard",
  downloadHref,
  showUpgradeCta = false,
}: MockResultViewProps) {
  const scores = [
    { label: "Overall", value: result.bandScore },
    { label: "Listening", value: result.listeningScore },
    { label: "Reading", value: result.readingScore },
    { label: "Writing", value: result.writingScore },
    // Speaking is paused: hide its tile unless an older attempt has a score.
    ...(SPEAKING_ENABLED || result.speakingScore != null
      ? [{ label: "Speaking", value: result.speakingScore }]
      : []),
  ];

  return (
    <div className="relative min-h-screen">
      <main className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="learner-page-header flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-primary">{modeLabel}</p>
            <h1 className="mt-1 text-3xl font-semibold text-foreground">{title}</h1>
            <p className="mt-2 max-w-3xl text-muted-foreground">
              {result.summary ??
                "Your estimated IELTS practice result has been saved to your dashboard."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href={dashboardHref}>
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Dashboard
              </Link>
            </Button>
            {downloadHref ? (
              <Button asChild variant="outline">
                <Link href={downloadHref}>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download report
                </Link>
              </Button>
            ) : null}
            <Button asChild>
              <Link href={retakeHref}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Retake
              </Link>
            </Button>
          </div>
        </div>

        <section className={`glass-panel grid overflow-hidden rounded-[24px] border sm:grid-cols-2 ${scores.length === 5 ? "md:grid-cols-5" : "md:grid-cols-4"}`}>
          {scores.map((score) => (
            <div
              key={score.label}
              className={`min-h-28 border-b border-border/60 p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 ${score.label === "Overall" ? "action-spotlight sm:col-span-2 md:col-span-1" : ""}`}
            >
              <p className="text-xs font-medium text-muted-foreground">{score.label}</p>
              <p className="mt-2 text-3xl font-bold text-foreground">{formatBand(score.value)}</p>
            </div>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-3">
          <InsightCard
            title="Strong areas"
            items={result.strongAreas}
            empty="No strong areas yet."
          />
          <InsightCard
            title="Weak areas"
            items={result.weakAreas}
            empty="No weak areas detected."
          />
          <InsightCard
            title="Recommended plan update"
            items={result.recommendations}
            empty="Complete more work to receive recommendations."
          />
        </section>

        <Card className="action-spotlight">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Target className="h-5 w-5 text-primary" aria-hidden="true" />
              Dashboard update
            </CardTitle>
            <CardDescription>
              This result is saved and will be used by your progress cards, weak-area detection, and
              study-plan recommendations.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button asChild variant="outline">
              <Link href="/study-plan">Update study plan</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/progress">View progress</Link>
            </Button>
            {showUpgradeCta ? (
              <Button asChild>
                <Link href="/pricing?required=fullMockTests">Upgrade for full skills practice</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <p className="text-sm text-muted-foreground">
          This is an estimated AI-generated score for practice purposes only. It is not an official
          IELTS score.
        </p>
      </main>
    </div>
  );
}

function InsightCard({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3">
        {items.length ? (
          items.map((item) => (
            <p key={item} className="quiet-row rounded-xl p-3 text-sm text-muted-foreground">
              {item}
            </p>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">{empty}</p>
        )}
      </CardContent>
    </Card>
  );
}

function formatBand(value: number | null) {
  return typeof value === "number" ? value.toFixed(1) : "-";
}
