import { CircleAlert, Clock3, CreditCard, Search } from "lucide-react";
import { PaymentStatus } from "@prisma/client";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { AdminStatCard } from "@/components/admin/admin-stat-card";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatCurrencyFromCents, formatDate } from "@/lib/format";
import { getAdminPayments } from "@/lib/admin";

export const dynamic = "force-dynamic";

type AdminPaymentsPageProps = {
  searchParams: Promise<{ q?: string; status?: string }>;
};

export default async function AdminPaymentsPage({ searchParams }: AdminPaymentsPageProps) {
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
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatCard
          title="Paid revenue"
          value={formatCurrencyFromCents(data.stats.revenueCents)}
          description={`${data.stats.paidCount} paid records`}
          icon={CreditCard}
        />
        <AdminStatCard title="Pending" value={data.stats.pendingCount} icon={Clock3} />
        <AdminStatCard title="Failed" value={data.stats.failedCount} icon={CircleAlert} />
        <AdminStatCard title="Refunded" value={data.stats.refundedCount} icon={CreditCard} />
      </section>

      <form className="grid gap-3 border border-border bg-white p-4 sm:grid-cols-[1fr_180px_auto]">
        <label className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            name="q"
            defaultValue={query.q ?? ""}
            className="pl-9"
            placeholder="User, invoice, or checkout ID"
            aria-label="Search payments"
          />
        </label>
        <select
          name="status"
          defaultValue={status}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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

      <Card>
        <CardHeader>
          <CardTitle>Payment records</CardTitle>
          <CardDescription>Latest 100 matching transactions stored in PostgreSQL.</CardDescription>
        </CardHeader>
        <CardContent>
          {data.payments.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th className="px-3 py-3 font-medium">Created</th>
                    <th className="px-3 py-3 font-medium">User</th>
                    <th className="px-3 py-3 font-medium">Plan</th>
                    <th className="px-3 py-3 font-medium">Amount</th>
                    <th className="px-3 py-3 font-medium">Status</th>
                    <th className="px-3 py-3 font-medium">Provider reference</th>
                  </tr>
                </thead>
                <tbody>
                  {data.payments.map((payment) => (
                    <tr key={payment.id} className="border-b border-border/70 last:border-0">
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(payment.createdAt)}
                      </td>
                      <td className="px-3 py-3">
                        <p className="font-medium text-foreground">
                          {payment.user.name ?? "Unnamed user"}
                        </p>
                        <p className="text-muted-foreground">{payment.user.email}</p>
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {payment.plan?.name ?? "-"}
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {formatCurrencyFromCents(payment.amountCents)}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">{payment.status}</td>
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
            <p className="text-sm text-muted-foreground">No payments match these filters.</p>
          )}
        </CardContent>
      </Card>
    </>
  );
}
