"use client";

import Link from "next/link";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardError({ reset }: { reset: () => void }) {
  return (
    <StudentShell
      eyebrow="Learner workspace"
      title="Dashboard"
      description="Your saved attempts remain available even when the dashboard summary cannot load."
    >
      <Card className="state-panel border-destructive/15">
        <CardContent className="grid justify-items-center gap-4 px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive-subtle text-destructive">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-semibold">Dashboard summary could not be loaded</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
              Try the summary again. You can still open your test library without changing or
              deleting any saved progress.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" onClick={reset}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry dashboard
            </Button>
            <Button asChild variant="outline">
              <Link href="/tests">Open test library</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </StudentShell>
  );
}
