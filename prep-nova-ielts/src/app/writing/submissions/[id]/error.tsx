"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function WritingSubmissionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const pathname = usePathname();
  const submissionId = pathname.split("/").filter(Boolean).at(-1) ?? "unavailable";
  const encodedId = encodeURIComponent(submissionId);

  useEffect(() => {
    // Do not log the response, essay, or provider message: those may contain private writing data.
    console.error("[writing-result] Result route failed safely.", {
      submissionId,
      digest: error.digest ?? null,
    });
  }, [error.digest, submissionId]);

  return (
    <main className="mx-auto grid min-h-[60vh] max-w-3xl place-items-center px-4 py-10 sm:px-6">
      <Card className="w-full" role="alert" aria-labelledby="writing-result-error-title">
        <CardHeader>
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div>
              <CardTitle id="writing-result-error-title">Your result could not be loaded</CardTitle>
              <CardDescription className="mt-1">
                Your submission is still saved. Retry this result, return to your Writing history,
                or contact support with the reference below.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-4">
          <p className="text-sm text-muted-foreground">
            Submission reference: <code>{submissionId}</code>
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={reset}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry result
            </Button>
            <Button asChild variant="outline">
              <Link href="/writing/submissions">Writing history</Link>
            </Button>
            <Button asChild variant="ghost">
              <Link href={`/contact?reference=writing-${encodedId}`}>Contact support</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
