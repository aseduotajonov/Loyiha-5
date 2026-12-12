import type { Metadata } from "next";
import Link from "next/link";
import {
  CircleAlert,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { SubscriptionSource, SubscriptionStatus } from "@prisma/client";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getAdminSubscriptions } from "@/lib/admin";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Admin · Subscriptions" };

export const dynamic = "force-dynamic";

type AdminSubscriptionsPageProps = {
  searchParams: Promise<{ q?: string; status?: string; source?: string }>;
};

export default async function AdminSubscriptionsPage({
  searchParams,
}: AdminSubscriptionsPageProps) {
  const query = await searchParams;
  const statuses = Object.values(SubscriptionStatus);
  const sources = Object.values(SubscriptionSource);
  const status = statuses.includes(query.status as SubscriptionStatus)
    ? (query.status as SubscriptionStatus)
    : "ALL";
  const source = sources.includes(query.source as SubscriptionSource)
    ? (query.source as SubscriptionSource)
    : "ALL";
  const data = await getAdminSubscriptions({ search: query.q, status, source });

  return (
    <>
      <AdminPageHeader
        title="Subscriptions"
        description="Monitor Stripe lifecycle updates and audited manual access from one database view."
        eyebrow="People & billing"
        tone="violet"
        action={
          <Button
            asChild
            className="bg-surface text-foreground hover:bg-[#eef2ff]"
          >
            <Link href="/admin/users">
              <Users className="h-4 w-4" aria-hidden="true" />
              Grant manual access
            </Link>
          </Button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          title="Active"
          value={data.stats.active}
          icon={ShieldCheck}
          tone="emerald"
        />
        <AdminStatCard
          title="Trialing"
          value={data.stats.trialing}
          icon={Sparkles}
          tone="sky"
        />
        <AdminStatCard
          title="Past due"
          value={data.stats.pastDue}
          icon={CircleAlert}
          tone="orange"
        />
        <AdminStatCard
          title="Manual access"
          value={data.stats.manual}
          icon={Users}
          tone="violet"
        />
      </section>

      <form className="surface-card grid gap-3 rounded-3xl border p-4 lg:grid-cols-[1fr_180px_180px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={query.q ?? ""}
            className="h-11 rounded-xl bg-card pl-9"
            placeholder="User or subscription ID"
            aria-label="Search subscriptions"
          />
        </label>
        <select
          name="status"
          defaultValue={status}
          className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Subscription status"
        >
          <option value="ALL">All statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <select
          name="source"
          defaultValue={source}
          className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Subscription source"
        >
          <option value="ALL">All sources</option>
          {sources.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <Button type="submit">Filter</Button>
      </form>

      <section className="surface-card rounded-3xl border p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-foreground">
            Subscription records
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Latest 100 matching plan assignments and provider states.
          </p>
        </div>
        <div className="mt-4">
          {data.subscriptions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-left text-sm">
                <thead className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 font-medium">User</th>
                    <th className="px-3 py-3 font-medium">Plan</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Source</th>
                    <th className="px-3 py-3 font-medium">Period end</th>
                    <th className="px-3 py-3 font-medium">Payments</th>
                    <th className="px-3 py-3 font-medium">Provider ID</th>
                  </tr>
                </thead>
                <tbody>
                  {data.subscriptions.map((subscription) => (
                    <tr
                      key={subscription.id}
                      className="border-b border-border/70 transition-colors last:border-0 hover:bg-muted/40"
                    >
                      <td className="px-3 py-3">
                        <p className="font-medium text-foreground">
                          {subscription.user.name ?? "Unnamed user"}
                        </p>
                        <p className="text-muted-foreground">
                          {subscription.user.email}
                        </p>
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {subscription.plan.name}
                      </td>
                      <td className="px-3 py-3">
                        <AdminStatusPill value={subscription.status} />
                      </td>
                      <td className="px-3 py-3">
                        <AdminStatusPill value={subscription.source} />
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(subscription.currentPeriodEnd)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {subscription._count.payments}
                      </td>
                      <td className="max-w-60 truncate px-3 py-3 font-mono text-xs text-muted-foreground">
                        {subscription.providerSubId ?? subscription.id}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
              No subscriptions match these filters.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
