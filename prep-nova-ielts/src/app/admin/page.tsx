import { Activity, BadgeDollarSign, Brain, ClipboardCheck, Crown, Star, Users } from "lucide-react";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatBand, formatCurrencyFromCents, formatDate } from "@/lib/format";
import { getAdminDashboardData } from "@/lib/admin";

export const dynamic = "force-dynamic";
export default async function AdminDashboardPage() {
  const data = await getAdminDashboardData();

  return (
    <>
      <AdminPageHeader
        title="Admin dashboard"
        description="Operational overview for users, subscriptions, test activity, AI usage, and revenue."
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Admin stats">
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
        />
        <AdminStatCard
          title="Premium users"
          value={data.stats.premiumUsers}
          description="Active or trialing Premium plans"
          icon={Crown}
        />
        <AdminStatCard
          title="Tests completed"
          value={data.stats.testsCompleted}
          description="Submitted or scored attempts"
          icon={ClipboardCheck}
        />
        <AdminStatCard
          title="AI checks used"
          value={data.stats.aiChecksUsed}
          description="Writing and speaking evaluations"
          icon={Brain}
        />
        <AdminStatCard
          title="Revenue"
          value={formatCurrencyFromCents(data.stats.revenueCents)}
          description="Paid payments total"
          icon={BadgeDollarSign}
        />
        <AdminStatCard
          title="Average band"
          value={formatBand(data.stats.averageBandScore)}
          description="Across saved test results"
          icon={Star}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Most popular tests</CardTitle>
            <CardDescription>Ranked by attempt count.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.mostPopularTests.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-sm">
                  <thead className="border-b border-border text-muted-foreground">
                    <tr>
                      <th className="py-3 font-medium">Test</th>
                      <th className="py-3 text-right font-medium">Attempts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.mostPopularTests.map((test) => (
                      <tr key={test.testId}>
                        <td className="py-3 font-medium text-foreground">{test.title}</td>
                        <td className="py-3 text-right text-muted-foreground">{test.attempts}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">
                No test attempts have been recorded yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
            <CardDescription>Latest admin actions, users, and attempts.</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentActivity.length ? (
              <div className="grid gap-3">
                {data.recentActivity.map((activity) => (
                  <div
                    key={`${activity.label}-${activity.id}`}
                    className="grid gap-1 rounded-md border border-border p-4 sm:grid-cols-[1fr_auto] sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">{activity.label}</p>
                      <p className="truncate text-sm text-muted-foreground">{activity.detail}</p>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {formatDate(activity.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-md border border-border p-4 text-sm text-muted-foreground">
                Recent activity will appear after users, tests, or admin logs are created.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
