import Link from "next/link";
import {
  PrepNovaIcon,
  PrepNovaIllustration,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { requireAuth } from "@/lib/rbac";

export default async function MessagesPage() {
  await requireAuth("/messages");

  return (
    <StudentShell
      title="Messages"
      description="Keep study conversations together when messaging becomes available."
    >
      <section
        className="grid min-h-[35rem] overflow-hidden rounded-[24px] border border-white/80 bg-white/58 shadow-[0_18px_48px_rgba(29,53,110,0.08)] backdrop-blur-2xl lg:grid-cols-[19rem_minmax(0,1fr)]"
        aria-labelledby="messages-empty-title"
      >
        <aside className="border-b border-border/70 bg-white/55 p-5 sm:p-6 lg:border-b-0 lg:border-r">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-foreground">Conversations</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Messages linked to your learner account will appear here.
              </p>
            </div>
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary">
              <PrepNovaIcon name="messages" className="h-5 w-5" />
            </span>
          </div>

          <div className="mt-6 rounded-2xl border border-dashed border-border bg-white/55 p-5 text-center">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-full bg-white text-primary shadow-sm">
              <PrepNovaIcon name="history" className="h-5 w-5" />
            </span>
            <p className="mt-3 text-sm font-bold text-foreground">
              No conversation history
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              This product does not yet have a conversation or unread-message
              store.
            </p>
          </div>

          <dl className="mt-6 grid gap-3 text-xs">
            <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
              <dt className="text-muted-foreground">Unread</dt>
              <dd className="font-bold text-foreground">Not available</dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Delivery</dt>
              <dd className="font-bold text-foreground">Not connected</dd>
            </div>
          </dl>
        </aside>

        <div className="relative grid content-center overflow-hidden p-6 sm:p-9 lg:p-12">
          <div className="relative z-10 max-w-xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-primary-subtle px-3 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-primary">
              <PrepNovaIcon name="info" className="h-3.5 w-3.5" />
              Messaging is not connected
            </p>
            <h2
              id="messages-empty-title"
              className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl"
            >
              Your study conversations will have a clear home
            </h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              PrepNova currently has no messaging backend, recipients,
              attachments, read receipts, or delivery workflow. A composer is
              intentionally not shown because it could imply that a message
              would be sent.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/help"
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-bold text-white transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                Open Help Center
                <PrepNovaIcon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link
                href="/study-plan"
                className="inline-flex min-h-11 items-center gap-2 rounded-[10px] border border-border bg-white/75 px-5 text-sm font-bold text-foreground transition hover:border-primary/30 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                Continue your plan
              </Link>
            </div>
          </div>

          <PrepNovaIllustration
            route="messages"
            className="pointer-events-none absolute -bottom-20 -right-20 hidden h-[25rem] w-[25rem] opacity-45 xl:block"
            priority
          />
        </div>
      </section>
    </StudentShell>
  );
}
