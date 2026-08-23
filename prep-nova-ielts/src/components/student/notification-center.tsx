"use client";

import { useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { EmptyState } from "@/components/student/empty-state";
import { Button } from "@/components/ui/button";

type NotificationItem = {
  id: string;
  title: string;
  message: string;
  type: string;
  readAt: Date | null;
  createdAt: Date;
};

export function NotificationCenter({ initialItems }: { initialItems: NotificationItem[] }) {
  const [items, setItems] = useState(initialItems);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unread = items.filter((item) => !item.readAt).length;

  async function markAllRead() {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "read-all" }),
      });
      if (!response.ok) throw new Error();
      const readAt = new Date();
      setItems((current) => current.map((item) => ({ ...item, readAt: item.readAt ?? readAt })));
    } catch {
      setError("Notifications could not be updated. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!items.length) {
    return (
      <EmptyState
        title="You are all caught up"
        description="Evaluation results, study-plan reminders, resumed attempts, and billing updates will appear here."
        icon={Bell}
        artwork="messages"
      />
    );
  }

  return (
    <section className="grid gap-4" aria-label="Notification list">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {unread
            ? `${unread} unread update${unread === 1 ? "" : "s"}`
            : "All updates have been read"}
        </p>
        {unread ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void markAllRead()}
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            {busy ? "Updating..." : "Mark all read"}
          </Button>
        ) : null}
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/20 bg-destructive-subtle p-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="grid gap-3">
        {items.map((item) => (
          <article
            key={item.id}
            className={`glass-card rounded-2xl border p-5 ${item.readAt ? "" : "shadow-[inset_3px_0_0_var(--primary),0_10px_28px_rgba(35,64,125,0.075)]"}`}
          >
            <div className="flex items-start gap-4">
              <span
                className={`mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full ${item.readAt ? "bg-muted-foreground/30" : "bg-primary"}`}
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h2 className="font-semibold text-foreground">{item.title}</h2>
                  <time
                    className="text-xs text-muted-foreground"
                    dateTime={item.createdAt.toISOString()}
                  >
                    {formatDate(item.createdAt)}
                  </time>
                </div>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.message}</p>
                <p className="mt-3 text-xs font-semibold uppercase tracking-[0.08em] text-primary">
                  {item.type.toLowerCase()}
                </p>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}
