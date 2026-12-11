"use client";

import { useState } from "react";
import { Bell, CheckCheck, CircleCheck, CreditCard, Info, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/student/empty-state";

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
    <section className="grid gap-5" aria-label="Notification list">
      <div className="pn-learner-hero flex flex-wrap items-center justify-between gap-4 rounded-[28px] p-6">
        <div className="relative flex items-center gap-4">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/12 text-white">
            <Bell className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-2xl font-bold text-white">
              {unread ? `${unread} unread` : "All caught up"}
            </p>
            <p className="text-sm text-white/65">
              {items.length} update{items.length === 1 ? "" : "s"} in the last 50
            </p>
          </div>
        </div>
        {unread ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void markAllRead()}
            className="relative inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground hover:bg-[#eef2ff] disabled:opacity-60 dark:bg-white dark:text-[#0d1530]"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            {busy ? "Updating..." : "Mark all read"}
          </button>
        ) : null}
      </div>
      {error ? (
        <p
          role="alert"
          className="rounded-2xl border border-destructive/20 bg-destructive-subtle p-3 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      <div className="grid gap-3">
        {items.map((item) => {
          const tone = typeTone(item.type);
          const Icon = tone.icon;
          return (
            <article
              key={item.id}
              className={`surface-card relative overflow-hidden rounded-3xl border p-5 ${
                item.readAt ? "" : "ring-1 ring-primary/25"
              }`}
            >
              {item.readAt ? null : (
                <span
                  className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-primary to-[#7c3aed]"
                  aria-hidden="true"
                />
              )}
              <div className="flex items-start gap-4">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${tone.tile}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="font-semibold text-foreground">
                      {item.title}
                      {item.readAt ? null : (
                        <span className="ml-2 inline-block h-2 w-2 rounded-full bg-primary align-middle" />
                      )}
                    </h2>
                    <time
                      className="rounded-full bg-muted px-2.5 py-1 text-xs text-muted-foreground"
                      dateTime={item.createdAt.toISOString()}
                    >
                      {formatDate(item.createdAt)}
                    </time>
                  </div>
                  <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{item.message}</p>
                  <span
                    className={`mt-3 inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-[0.08em] ${tone.chip}`}
                  >
                    {item.type.toLowerCase()}
                  </span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function typeTone(type: string) {
  switch (type) {
    case "SUCCESS":
      return {
        icon: CircleCheck,
        tile: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
        chip: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300",
      };
    case "WARNING":
      return {
        icon: TriangleAlert,
        tile: "bg-amber-500/15 text-amber-600 dark:text-amber-400",
        chip: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
      };
    case "BILLING":
      return {
        icon: CreditCard,
        tile: "bg-violet-500/12 text-violet-600 dark:text-violet-400",
        chip: "bg-violet-500/12 text-violet-700 dark:text-violet-300",
      };
    default:
      return {
        icon: Info,
        tile: "bg-primary/10 text-primary",
        chip: "bg-primary/10 text-primary",
      };
  }
}

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(value);
}
