import type { Metadata } from "next";
import { CircleAlert, Clock3, CreditCard, Search } from "lucide-react";
import { PaymentStatus } from "@prisma/client";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatusPill } from "@/components/admin/admin-status-pill";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatCurrencyFromCents, formatDate } from "@/lib/format";
import { getAdminPayments } from "@/lib/admin";

export const metadata: Metadata = { title: "Admin · Payments" };

export const dynamic = "force-dynamic";

type AdminPaymentsPageProps = {
  searchParams: Promise<{ q?: string; status?: string }>;
};

export default async function AdminPaymentsPage({
  searchParams,
}: AdminPaymentsPageProps) {
  const query = await searchParams;
  const statuses = Object.values(PaymentStatus);
  const status = statuses.includes(query.status as PaymentStatus)
    ? (query.status as PaymentStatus)
    : "ALL";
  const data = await getAdminPayments({ search: query.q, status });

  return (
    <>
      <AdminPageHeader
        title="Payments"
        description="Review Stripe transactions, pending checkouts, failures, refunds, and provider references."
        eyebrow="People & billing"
        tone="teal"
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          title="Paid revenue"
          value={formatCurrencyFromCents(data.stats.revenueCents)}
          description={`${data.stats.paidCount} paid records`}
          icon={CreditCard}
          tone="teal"
        />
        <AdminStatCard
          title="Pending"
          value={data.stats.pendingCount}
          icon={Clock3}
          tone="orange"
        />
        <AdminStatCard
          title="Failed"
          value={data.stats.failedCount}
          icon={CircleAlert}
          tone="pink"
        />
        <AdminStatCard
          title="Refunded"
          value={data.stats.refundedCount}
          icon={CreditCard}
          tone="violet"
        />
      </section>

      <form className="surface-card grid gap-3 rounded-3xl border p-4 sm:grid-cols-[1fr_180px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={query.q ?? ""}
            className="h-11 rounded-xl bg-card pl-9"
            placeholder="User, invoice, or checkout ID"
            aria-label="Search payments"
          />
        </label>
        <select
          name="status"
          defaultValue={status}
          className="h-11 rounded-xl border border-border bg-card px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label="Payment status"
        >
          <option value="ALL">All statuses</option>
          {statuses.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
        <Button type="submit">Filter</Button>
      </form>

      <section className="surface-card rounded-3xl border p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-foreground">Payment records</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Latest 100 matching transactions stored in PostgreSQL.
          </p>
        </div>
        <div className="mt-4">
          {data.payments.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border text-[11px] uppercase tracking-[0.08em] text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 font-medium">Created</th>
                    <th className="px-3 py-3 font-medium">User</th>
                    <th className="px-3 py-3 font-medium">Plan</th>
                    <th className="px-3 py-3 font-medium">Amount</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">
                      Provider reference
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-border/70 transition-colors last:border-0 hover:bg-muted/40"
                    >
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(payment.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-foreground">
                          {payment.user.name ?? "Unnamed user"}
                        </p>
                        <p className="text-muted-foreground">
                          {payment.user.email}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {payment.plan?.name ?? "-"}
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {formatCurrencyFromCents(payment.amountCents)}
                      </td>
                      <td className="px-3 py-3">
                        <AdminStatusPill value={payment.status} />
                      </td>
                      <td className="max-w-64 truncate px-3 py-3 font-mono text-xs text-muted-foreground">
                        {payment.providerInvoiceId ??
                          payment.checkoutSessionId ??
                          payment.providerPaymentId ??
                          "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="rounded-2xl bg-muted/50 p-4 text-sm text-muted-foreground">
              No payments match these filters.
            </p>
          )}
        </div>
      </section>
    </>
  );
}
