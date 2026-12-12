import type { Metadata } from "next";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BadgeDollarSign,
  Brain,
  ClipboardCheck,
  Crown,
  FileUp,
  History,
  Newspaper,
  ShieldCheck,
  Star,
  UserPlus,
  Users,
} from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { formatBand, formatCurrencyFromCents, formatDate } from "@/lib/format";
import { getAdminDashboardData } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin" };

export const dynamic = "force-dynamic";

function activityStyle(label: string) {
  const key = label.toLowerCase();
  if (key.includes("attempt"))
    return {
      icon: ClipboardCheck,
      className: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
    };
  if (key.includes("user"))
    return {
      icon: UserPlus,
      className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    };
  if (key.includes("article"))
    return {
      icon: Newspaper,
      className: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
    };
  return {
    icon: ShieldCheck,
    className: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
  };
}

export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();
  const topAttempts = Math.max(
    1,
    ...data.mostPopularTests.map((test) => test.attempts),
  );

  return (
    <>
      <AdminPageHeader
        title="Admin dashboard"
        description="Users, subscriptions, test activity, AI usage and revenue at a glance."
        eyebrow="Overview"
        action={
          <Link
            href="/admin/tests/import-ielts"
            className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff]"
          >
            <FileUp className="h-4 w-4" aria-hidden="true" />
            Import IELTS PDF
          </Link>
        }
      />

      <section
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Admin stats"
      >
        <AdminStatCard
          title="Total users"
          value={data.stats.totalUsers}
          description="Registered accounts"
          icon={Users}
        />
        <AdminStatCard
          title="Active users"
          value={data.stats.activeUsers}
          description="Updated in the last 30 days"
          icon={Activity}
          tone="emerald"
        />
        <AdminStatCard
          title="Premium users"
          value={data.stats.premiumUsers}
          description="Active or trialing Premium plans"
          icon={Crown}
          tone="violet"
        />
        <AdminStatCard
          title="Tests completed"
          value={data.stats.testsCompleted}
          description="Submitted or scored attempts"
          icon={ClipboardCheck}
          tone="sky"
        />
        <AdminStatCard
          title="AI checks used"
          value={data.stats.aiChecksUsed}
          description="Writing and speaking evaluations"
          icon={Brain}
          tone="pink"
        />
        <AdminStatCard
          title="Revenue"
          value={formatCurrencyFromCents(data.stats.revenueCents)}
          description="Paid payments total"
          icon={BadgeDollarSign}
          tone="teal"
        />
        <AdminStatCard
          title="Average band"
          value={formatBand(data.stats.averageBandScore)}
          description="Across saved test results"
          icon={Star}
          tone="orange"
        />
        <Link
          href="/admin/users"
          className="group flex h-full flex-col justify-between gap-4 rounded-3xl border border-dashed border-primary/30 bg-primary/5 p-5 transition hover:border-primary/50 hover:bg-primary/10"
        >
          <p className="text-sm font-semibold text-primary">Manage people</p>
          <p className="text-sm leading-6 text-muted-foreground">
            Change roles, grant access and review accounts.
          </p>
          <span className="inline-flex items-center gap-2 text-sm font-bold text-primary">
            Open users
            <ArrowRight
              className="h-4 w-4 transition group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="surface-card rounded-3xl border p-5 sm:p-6">
          <h2 className="text-lg font-bold text-foreground">
            Most popular tests
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Ranked by attempt count.
          </p>
          {data.mostPopularTests.length ? (
            <ol className="mt-5 grid gap-3">
              {data.mostPopularTests.map((test, index) => (
                <li
                  key={test.testId}
                  className="grid grid-cols-[auto_1fr_auto] items-center gap-3"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-muted text-xs font-bold text-muted-foreground">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {test.title}
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-primary to-[#8b5cf6]"
                        style={{
                          width: `${(test.attempts / topAttempts) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {test.attempts}
                    <span className="sr-only"> attempts</span>
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-5 rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
              No test attempts have been recorded yet.
            </p>
          )}
        </section>

        <section className="surface-card rounded-3xl border p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-foreground">
              Recent activity
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Latest admin actions, sign-ups and attempts.
          </p>
          {data.recentActivity.length ? (
            <ul className="mt-5 grid">
              {data.recentActivity.map((activity) => {
                const style = activityStyle(activity.label);
                return (
                  <li
                    key={`${activity.label}-${activity.id}`}
                    className="grid grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-border/60 py-3 first:border-t-0 first:pt-0"
                  >
                    <span
                      className={`grid h-9 w-9 place-items-center rounded-xl ${style.className}`}
                    >
                      <style.icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {activity.label}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {activity.detail}
                      </p>
                    </div>
                    <p className="whitespace-nowrap text-xs text-muted-foreground">
                      {formatDate(activity.createdAt)}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-5 rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
              Recent activity will appear after users, tests, or admin logs are
              created.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
