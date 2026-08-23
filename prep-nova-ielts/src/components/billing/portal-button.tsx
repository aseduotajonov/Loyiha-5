"use client";

import { useState, useTransition } from "react";
import { PrepNovaIcon } from "@/components/prepnova/prepnova-assets";
import { Button } from "@/components/ui/button";

export function PortalButton() {
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function openPortal() {
    startTransition(async () => {
      setMessage(null);
      try {
        const response = await fetch("/api/billing/portal", { method: "POST" });
        const body = (await response.json().catch(() => null)) as {
          url?: string;
          error?: string;
        } | null;
        if (!response.ok || !body?.url) {
          setMessage(
            body?.error ?? "Unable to open billing management. Try again.",
          );
          return;
        }
        window.location.assign(body.url);
      } catch {
        setMessage(
          "Unable to reach Stripe billing. Check your connection and try again.",
        );
      }
    });
  }

  return (
    <div className="grid justify-items-start gap-2">
      <Button
        type="button"
        variant="outline"
        disabled={isPending}
        aria-busy={isPending}
        onClick={openPortal}
      >
        {isPending ? (
          <PrepNovaIcon name="refresh" className="h-4 w-4 animate-spin" />
        ) : (
          <PrepNovaIcon name="external-link" className="h-4 w-4" />
        )}
        {isPending
          ? "Opening Stripe billing..."
          : "Manage payment and subscription"}
      </Button>
      {message ? (
        <p className="text-sm text-destructive" role="alert">
          {message}
        </p>
      ) : null}
    </div>
  );
}
