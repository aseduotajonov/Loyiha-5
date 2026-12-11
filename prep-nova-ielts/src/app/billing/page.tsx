import type { Metadata } from "next";
import { SPEAKING_ENABLED } from "@/constants/speaking";
import type { ReactNode } from "react";
import Link from "next/link";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { PortalButton } from "@/components/billing/portal-button";
import {
  PrepNovaIcon,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";
import { StudentShell } from "@/components/student/student-shell";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  formatBillingInterval,
  formatPlanPrice,
  isRecurringBillingInterval,
} from "@/constants/billing";
import { formatDate } from "@/lib/format";
import { getDiagnosticUsage } from "@/lib/diagnostic-plan";
import {
  getPublicSiteConfiguration,
  isPaidCheckoutAvailable,
} from "@/lib/public-site";
import { requireAuth } from "@/lib/rbac";
import { getSpeakingAiUsage } from "@/lib/speaking";
import { getStudentProfile } from "@/lib/student-dashboard";
import { getBillingOverview, getPracticeUsage } from "@/lib/subscription";
import { formatUzs, getCheckoutProviders, getPlanPriceUzs } from "@/lib/local-payments";
import { getWritingAiUsage } from "@/lib/writing";

export const metadata: Metadata = { title: "Billing" };

export const dynamic = "force-dynamic";

type BillingPageProps = {
  searchParams: Promise<{
    checkout?: string;
    session_id?: string;
    plan?: string;
  }>;
};

type BillingOverview = Awaited<ReturnType<typeof getBillingOverview>>;
type BillingPayment = BillingOverview["payments"][number];
type CheckoutPayment = BillingOverview["checkoutPayment"];
type PaidPlan = BillingOverview["paidPlans"][number];

export default async function BillingPage({ searchParams }: BillingPageProps) {
  const [session, query] = await Promise.all([requireAuth(), searchParams]);
  const [
    data,
    user,
    practiceUsage,
    diagnosticUsage,
    writingUsage,
    speakingUsage,
  ] = await Promise.all([
    getBillingOverview(session.user.id, query.session_id),
    getStudentProfile(session.user.id),
    getPracticeUsage(session.user.id),
    getDiagnosticUsage(session.user.id),
    getWritingAiUsage(session.user.id),
    getSpeakingAiUsage(session.user.id),
  ]);
  const { access } = data;
  const publicSite = getPublicSiteConfiguration();
  const checkoutAvailable = isPaidCheckoutAvailable(publicSite);
  const relevantSubscription =
    access.subscription ??
    data.manageableStripeSubscription ??
    (data.latestSubscription?.plan.slug !== "free"
      ? data.latestSubscription
      : null);
  const latestPayment = data.payments[0];
  const displayName = user.name?.trim() || "Student";
  const accessStatus = access.subscription
    ? formatSubscriptionStatus(access.subscription.status)
    : data.manageableStripeSubscription?.status === "PAST_DUE"
      ? "Free access · payment past due"
      : "Active Free access";

  return (
    <StudentShell
      title="Account & Plan"
      description="Review your profile, current access, real usage, payments, and supported security flows."
    >
      <div className="grid gap-5">
        <CheckoutReturnNotice
          checkout={query.checkout}
          payment={data.checkoutPayment}
          retryPlan={query.plan}
        />

        {query.checkout !== "success" && latestPayment?.status === "FAILED" ? (
          <StatusNotice
            variant="danger"
            title="Payment needs attention"
            description="The latest recorded payment failed. Paid access is not granted from a failed payment."
            action={
              data.canManageStripe ? (
                <PortalButton />
              ) : (
                <Button asChild size="sm">
                  <Link href="/pricing">Choose a plan and retry</Link>
                </Button>
              )
            }
          />
        ) : null}

        {query.checkout !== "success" &&
        latestPayment?.status === "PENDING" &&
        !access.isPaid ? (
          <StatusNotice
            variant="info"
            title="Payment confirmation pending"
            description="No paid access has been granted yet. This page updates after a signed Stripe event confirms payment."
            action={
              <Button asChild size="sm" variant="outline">
                <Link href="/billing">Refresh status</Link>
              </Button>
            }
          />
        ) : null}

        <section
          className="pn-learner-hero grid gap-5 rounded-[28px] p-6 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:p-8"
          aria-labelledby="account-summary-title"
        >
          {user.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.image}
              alt=""
              className="h-[72px] w-[72px] rounded-full object-cover ring-4 ring-white/15"
            />
          ) : (
            <span className="flex h-[72px] w-[72px] items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#8b5cf6] text-2xl font-bold text-white ring-4 ring-white/15">
              {initials(displayName)}
            </span>
          )}
          <div className="min-w-0">
            <h2
              id="account-summary-title"
              className="truncate text-2xl font-bold tracking-tight text-white"
            >
              {displayName}
            </h2>
            <p className="mt-1 truncate text-sm text-white/65">
              {user.email}
            </p>
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90">
              <PrepNovaIcon name="premium" className="h-3.5 w-3.5" />
              {access.plan.name} · {accessStatus}
            </p>
          </div>
          <Link
            href="/profile"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-surface px-5 text-sm font-bold text-foreground transition hover:bg-[#eef2ff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 dark:bg-white dark:text-[#0d1530]"
          >
            <PrepNovaIcon name="edit" className="h-4 w-4" />
            Edit profile
          </Link>
        </section>

        <section className="grid gap-5 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
          <div className="grid h-fit gap-5">
            <section
              className="glass-panel rounded-3xl border p-5 sm:p-6"
              aria-labelledby="current-plan-title"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-primary to-[#8b5cf6] text-white shadow-[0_8px_20px_rgba(91,92,240,0.3)]">
                  <PrepNovaIcon name="premium" className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground">
                    Current plan
                  </p>
                  <h2
                    id="current-plan-title"
                    className="mt-0.5 text-2xl font-bold tracking-tight"
                  >
                    {access.plan.name}
                  </h2>
                </div>
              </div>

              <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
                <BillingFact label="Access status" value={accessStatus} />
                <BillingFact
                  label="Billing source"
                  value={formatBillingSource(
                    access.subscription?.source ??
                      data.manageableStripeSubscription?.source,
                  )}
                />
              </dl>

              {relevantSubscription ? (
                <div className="mt-4 rounded-xl bg-muted p-4 text-xs leading-5 text-muted-foreground">
                  {relevantSubscription.plan.slug !== access.plan.slug ? (
                    <p className="font-bold text-foreground">
                      Latest subscription: {relevantSubscription.plan.name}.
                      Current access follows its confirmed status.
                    </p>
                  ) : null}
                  <p
                    className={
                      relevantSubscription.plan.slug !== access.plan.slug
                        ? "mt-1"
                        : ""
                    }
                  >
                    {formatSubscriptionPeriod(relevantSubscription)}
                  </p>
                </div>
              ) : (
                <p className="mt-4 rounded-xl bg-muted p-4 text-xs leading-5 text-muted-foreground">
                  No paid subscription period is recorded for this account.
                </p>
              )}

              <div className="mt-6 border-t border-border/70 pt-5">
                <h3 className="text-sm font-bold">Included usage this month</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Allowances reset at the start of each calendar month.
                </p>
                <div className="mt-4 grid gap-2">
                  <UsageRow
                    icon="all-tests"
                    label="Practice tests"
                    used={practiceUsage.used}
                    limit={practiceUsage.limit}
                  />
                  <UsageRow
                    icon="full-mock"
                    label="Mini mocks"
                    used={diagnosticUsage.used}
                    limit={diagnosticUsage.limit}
                  />
                  <UsageRow
                    icon="writing"
                    label="Writing AI feedback"
                    used={writingUsage.used}
                    limit={writingUsage.limit}
                  />
                  {SPEAKING_ENABLED ? (
                    <UsageRow
                      icon="speaking"
                      label="Speaking AI practice"
                      used={speakingUsage.used}
                      limit={speakingUsage.limit}
                    />
                  ) : null}
                </div>
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                {data.canManageStripe ? <PortalButton /> : null}
                <Button
                  asChild
                  variant={data.canManageStripe ? "outline" : "default"}
                >
                  <Link href="/pricing">Compare plans</Link>
                </Button>
                <Button asChild variant="outline">
                  <a href="#payment-history">View invoices</a>
                </Button>
              </div>
            </section>

            <section
              className="glass-card rounded-3xl border p-5 sm:p-6"
              aria-labelledby="payment-method-title"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-subtle text-primary">
                  <PrepNovaIcon name="credit-card" className="h-5 w-5" />
                </span>
                <h2 id="payment-method-title" className="text-base font-bold">
                  Payment method
                </h2>
              </div>
              <p className="mt-4 text-sm leading-6 text-muted-foreground">
                {data.canManageStripe
                  ? "Payment details are managed securely by Stripe. PrepNova does not store card brand, full number, or last four digits, so no masked card is invented here."
                  : "No Stripe customer or local payment-method details are connected to this account."}
              </p>
              {data.canManageStripe ? (
                <div className="mt-4">
                  <PortalButton />
                </div>
              ) : null}
            </section>
          </div>

          <div className="grid h-fit gap-5">
            <section
              className="glass-panel rounded-3xl border p-5 sm:p-6"
              aria-labelledby="account-security-title"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-subtle text-primary">
                  <PrepNovaIcon name="shield" className="h-5 w-5" />
                </span>
                <div>
                  <h2
                    id="account-security-title"
                    className="text-base font-bold"
                  >
                    Account security
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Supported sign-in and recovery behavior.
                  </p>
                </div>
              </div>
              <div className="mt-4 grid">
                <AccountRow
                  icon="lock"
                  title="Password"
                  description={
                    user.passwordHash
                      ? "Email-and-password sign-in is enabled. Reset uses the verified email flow."
                      : "No password credential is recorded for this account."
                  }
                  status={user.passwordHash ? "Enabled" : "Not set"}
                  actionHref={
                    user.passwordHash ? "/forgot-password" : undefined
                  }
                  actionLabel={user.passwordHash ? "Reset" : undefined}
                />
                <AccountRow
                  icon="shield"
                  title="Two-step verification"
                  description="No two-step verification backend is implemented."
                  status="Not available"
                />
                <AccountRow
                  icon="devices"
                  title="Active sessions"
                  description="JWT sessions do not provide reliable device names, locations, or a revocation list."
                  status="Management unavailable"
                  last
                />
              </div>
            </section>

            <section
              className="glass-card rounded-3xl border p-5 sm:p-6"
              aria-labelledby="sign-in-method-title"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-reading-subtle text-reading-strong">
                  <PrepNovaIcon name="account" className="h-5 w-5" />
                </span>
                <h2 id="sign-in-method-title" className="text-base font-bold">
                  Sign-in method
                </h2>
              </div>
              <div className="mt-4 flex items-center justify-between gap-4 rounded-xl border border-border/70 bg-surface/55 p-4">
                <div>
                  <p className="text-sm font-bold">Email and password</p>
                  <p className="mt-1 truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                <span className="rounded-full bg-reading-subtle px-3 py-1 text-[10px] font-bold text-reading-strong">
                  Connected
                </span>
              </div>
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Google, Apple, and other external providers are not configured,
                so they are not listed.
              </p>
            </section>
          </div>
        </section>

        {access.plan.slug === "free" && !data.manageableStripeSubscription ? (
          <section aria-labelledby="available-plans-title">
            <div className="mb-3">
              <h2 id="available-plans-title" className="text-base font-bold">
                Available upgrades
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Real plans currently published for checkout.
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {data.paidPlans.map((plan) => (
                <UpgradeCard
                  key={plan.id}
                  plan={plan}
                  currentPlanSlug={access.plan.slug}
                  checkoutAvailable={checkoutAvailable}
                  prepaidActive={access.subscription?.source === "PREPAID"}
                />
              ))}
            </div>
          </section>
        ) : null}

        <PaymentHistory payments={data.payments} />

        <section
          className="rounded-3xl border border-destructive/20 bg-destructive-subtle/45 p-5 sm:p-6"
          aria-labelledby="account-closure-title"
        >
          <div className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-surface/70 text-destructive">
              <PrepNovaIcon name="trash" className="h-5 w-5" />
            </span>
            <div>
              <h2
                id="account-closure-title"
                className="text-sm font-bold text-destructive"
              >
                Account closure
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                Self-service account deletion and confirmation are not
                implemented. No destructive button is shown because it would not
                complete a real backend flow.
              </p>
            </div>
            <Link
              href="/privacy"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-xs font-bold text-primary hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Review privacy policy
              <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
          </div>
        </section>

        <section
          className="glass-card rounded-3xl border p-5 sm:p-6"
          aria-labelledby="billing-policy-title"
        >
          <h2 id="billing-policy-title" className="text-base font-bold">
            Billing help and policy
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            PrepNova changes access only after signed Stripe events. A checkout
            return alone does not grant paid access, and Stripe shows the final
            total and available management actions.
          </p>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <PolicyLink href="/terms">Terms</PolicyLink>
            <PolicyLink href="/privacy">Privacy</PolicyLink>
            <PolicyLink href="/refund-policy">Refund policy</PolicyLink>
            {publicSite.supportEmail ? (
              <a
                className="inline-flex min-h-11 items-center px-1 text-sm font-bold text-primary hover:underline"
                href={`mailto:${publicSite.supportEmail}`}
              >
                Contact support
              </a>
            ) : null}
          </div>
        </section>
      </div>
    </StudentShell>
  );
}

function CheckoutReturnNotice({
  checkout,
  payment,
  retryPlan,
}: {
  checkout?: string;
  payment: CheckoutPayment;
  retryPlan?: string;
}) {
  if (checkout === "canceled") {
    const retryHref =
      retryPlan === "basic" || retryPlan === "premium"
        ? `/pricing?plan=${retryPlan}#plan-${retryPlan}`
        : "/pricing";
    return (
      <StatusNotice
        variant="warning"
        title="Checkout canceled"
        description="No new paid access was granted. You can review the plan again when you are ready."
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={retryHref}>Return to pricing</Link>
          </Button>
        }
      />
    );
  }

  if (checkout === "pending") {
    return (
      <StatusNotice
        variant="info"
        title="Payment is being confirmed"
        description="Payme and Click confirm payments within a minute. Refresh this page to see your updated plan. If the plan does not change, contact support with your payment receipt."
      />
    );
  }

  if (checkout !== "success") return null;

  if (payment?.status === "PAID") {
    return (
      <StatusNotice
        variant="success"
        title="Payment confirmed"
        description={`Stripe confirmed the ${payment.plan?.name ?? "paid"} plan payment. Your confirmed access is shown below.`}
        action={
          <Button asChild size="sm">
            <Link href="/dashboard">Continue to Today</Link>
          </Button>
        }
      />
    );
  }

  if (payment?.status === "FAILED") {
    return (
      <StatusNotice
        variant="danger"
        title="Payment was not completed"
        description="Stripe did not confirm this payment, so no paid access was granted. Review the payment record below before retrying."
        action={
          <Button asChild size="sm">
            <Link href="/pricing">Choose a plan and retry</Link>
          </Button>
        }
      />
    );
  }

  return (
    <StatusNotice
      variant="info"
      title="Waiting for payment confirmation"
      description={
        payment
          ? "Checkout returned successfully, but the signed Stripe confirmation is still pending. No paid access is granted until it arrives."
          : "This checkout return could not be matched to a payment on your account. Review payment history or contact support if Stripe charged you."
      }
      action={
        <Button asChild size="sm" variant="outline">
          <Link href="/billing">Refresh status</Link>
        </Button>
      }
    />
  );
}

function UpgradeCard({
  plan,
  currentPlanSlug,
  checkoutAvailable,
  prepaidActive,
}: {
  plan: PaidPlan;
  currentPlanSlug: string;
  checkoutAvailable: boolean;
  prepaidActive: boolean;
}) {
  if (plan.slug !== "basic" && plan.slug !== "premium") return null;
  const intervalLabel = formatBillingInterval(plan.interval);

  const featured = plan.slug === "premium";

  return (
    <Card
      className={`relative overflow-hidden rounded-3xl ${featured ? "border-primary/40 shadow-[0_16px_40px_rgba(49,87,225,0.14)]" : ""}`}
    >
      {featured ? (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-primary via-[#6366f1] to-[#8b5cf6]"
        />
      ) : null}
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>{plan.name}</CardTitle>
          {featured ? (
            <span className="rounded-full bg-gradient-to-r from-primary to-[#8b5cf6] px-2.5 py-1 text-[11px] font-bold text-white">
              Most complete
            </span>
          ) : null}
        </div>
        <CardDescription>{plan.description}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <p className="text-3xl font-bold tracking-tight text-foreground">
          {formatPlanPrice(plan.priceCents, plan.currency)}
          <span className="ml-1.5 text-sm font-medium tracking-normal text-muted-foreground">
            {plan.interval === "LIFETIME" ? "one-time" : `/ ${intervalLabel}`} ·{" "}
            {plan.currency}
          </span>
        </p>
        <CheckoutButton
          planSlug={plan.slug}
          authenticated
          currentPlanSlug={currentPlanSlug}
          checkoutAvailable={checkoutAvailable && plan.interval !== "LIFETIME"}
          providers={getCheckoutProviders()}
          localPriceLabel={localPriceLabel(plan)}
          prepaidActive={prepaidActive}
          priceLabel={formatPlanPrice(plan.priceCents, plan.currency)}
          intervalLabel={intervalLabel}
          recurring={isRecurringBillingInterval(plan.interval)}
        />
      </CardContent>
    </Card>
  );
}

function PaymentHistory({ payments }: { payments: BillingPayment[] }) {
  return (
    <Card id="payment-history">
      <CardHeader className="gap-1 p-4 pb-3 sm:p-4 sm:pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <PrepNovaIcon name="invoice" className="h-5 w-5 text-primary" />
          Payment history
        </CardTitle>
        <CardDescription>
          Payment and invoice records received from Stripe or recorded for
          manual access.
        </CardDescription>
      </CardHeader>
      <CardContent className="p-4 pt-0 sm:p-4 sm:pt-0">
        {payments.length ? (
          <>
            <div className="grid gap-3 md:hidden">
              {payments.map((payment) => (
                <article key={payment.id} className="quiet-row rounded-xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-foreground">
                        {payment.plan?.name ?? "Plan"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {formatDate(payment.createdAt)} ·{" "}
                        {formatPlanPrice(payment.amountCents, payment.currency)}{" "}
                        {payment.currency}
                      </p>
                    </div>
                    <PaymentStatusBadge status={payment.status} />
                  </div>
                  {payment.status === "FAILED" && payment.failureMessage ? (
                    <p className="mt-3 text-sm text-destructive">
                      {payment.failureMessage}
                    </p>
                  ) : null}
                  {payment.receiptUrl ? (
                    <InvoiceLink
                      href={payment.receiptUrl}
                      label="Open invoice"
                    />
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">
                      No invoice link recorded.
                    </p>
                  )}
                </article>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  Payment and invoice history
                </caption>
                <thead className="border-b border-border text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Plan
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium">
                      Invoice
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="border-b border-border/70 last:border-0"
                    >
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatDate(payment.createdAt)}
                      </td>
                      <td className="px-3 py-3 font-medium text-foreground">
                        {payment.plan?.name ?? "Plan"}
                      </td>
                      <td className="px-3 py-3 text-muted-foreground">
                        {formatPlanPrice(payment.amountCents, payment.currency)}{" "}
                        {payment.currency}
                      </td>
                      <td className="px-3 py-3">
                        <PaymentStatusBadge status={payment.status} />
                        {payment.status === "FAILED" &&
                        payment.failureMessage ? (
                          <p className="mt-1 max-w-64 text-xs text-destructive">
                            {payment.failureMessage}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-3 py-3">
                        {payment.receiptUrl ? (
                          <InvoiceLink href={payment.receiptUrl} label="Open" />
                        ) : (
                          <span className="text-muted-foreground">
                            Not available
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="state-panel rounded-2xl p-6 text-center">
            <p className="font-medium text-foreground">
              No payment records yet
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Free-plan use does not create a payment record.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function BillingFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-muted/60 px-4 py-3">
      <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium text-foreground">{value}</dd>
    </div>
  );
}

function UsageRow({
  icon,
  label,
  used,
  limit,
}: {
  icon: PrepNovaIconName;
  label: string;
  used: number;
  limit: number | null;
}) {
  const percent =
    limit === null || limit <= 0
      ? 0
      : Math.min(100, Math.round((used / limit) * 100));
  const full = limit !== null && limit > 0 && used >= limit;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-border/70 px-3 py-3 text-sm">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-subtle text-primary">
        <PrepNovaIcon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-3">
          <span className="truncate font-semibold text-foreground">
            {label}
          </span>
          <span
            className={`shrink-0 text-xs font-bold tabular-nums ${full ? "text-warning" : "text-muted-foreground"}`}
          >
            {limit === null
              ? `${used} used · Unlimited`
              : `${used} / ${limit} used`}
          </span>
        </div>
        {limit !== null ? (
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${full ? "bg-warning" : "bg-gradient-to-r from-primary to-[#8b5cf6]"}`}
              style={{ width: `${percent}%` }}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AccountRow({
  icon,
  title,
  description,
  status,
  actionHref,
  actionLabel,
  last = false,
}: {
  icon: PrepNovaIconName;
  title: string;
  description: string;
  status: string;
  actionHref?: string;
  actionLabel?: string;
  last?: boolean;
}) {
  return (
    <div
      className={`grid gap-3 py-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center ${
        last ? "" : "border-b border-border/70"
      }`}
    >
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-muted text-primary">
        <PrepNovaIcon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-sm font-bold">{title}</h3>
          <span className="rounded-full bg-muted px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
            {status}
          </span>
        </div>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">
          {description}
        </p>
      </div>
      {actionHref && actionLabel ? (
        <Link
          href={actionHref}
          className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-bold text-primary hover:bg-primary-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {actionLabel}
          <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
        </Link>
      ) : null}
    </div>
  );
}

function PolicyLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1.5 px-1 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
      <PrepNovaIcon name="arrow-right" className="h-3.5 w-3.5" />
    </Link>
  );
}

function PaymentStatusBadge({ status }: { status: string }) {
  const classes =
    status === "PAID"
      ? "bg-success-subtle text-success"
      : status === "FAILED"
        ? "bg-destructive-subtle text-destructive"
        : status === "REFUNDED"
          ? "bg-information-subtle text-information"
          : "bg-warning-subtle text-warning";
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${classes}`}
    >
      {formatPaymentStatus(status)}
    </span>
  );
}

function InvoiceLink({ href, label }: { href: string; label: string }) {
  return (
    <a
      className="mt-3 inline-flex items-center gap-1.5 font-medium text-primary hover:underline md:mt-0"
      href={href}
      target="_blank"
      rel="noreferrer"
    >
      {label}
      <PrepNovaIcon name="external-link" className="h-3.5 w-3.5" />
    </a>
  );
}

function StatusNotice({
  title,
  description,
  variant,
  action,
}: {
  title: string;
  description: string;
  variant: "success" | "danger" | "warning" | "info";
  action?: ReactNode;
}) {
  const icon: PrepNovaIconName =
    variant === "success"
      ? "check"
      : variant === "danger"
        ? "error"
        : variant === "warning"
          ? "warning"
          : "info";
  const classes =
    variant === "success"
      ? "border-success/30 bg-success-subtle"
      : variant === "danger"
        ? "border-destructive/30 bg-destructive-subtle"
        : variant === "warning"
          ? "border-warning/30 bg-warning-subtle"
          : "border-information/30 bg-information-subtle";

  return (
    <div
      className={`grid gap-4 rounded-lg border p-4 sm:grid-cols-[1fr_auto] sm:items-center ${classes}`}
      role={variant === "danger" ? "alert" : "status"}
    >
      <div className="flex items-start gap-3">
        <PrepNovaIcon
          name={icon}
          className="mt-0.5 h-5 w-5 shrink-0 text-foreground"
        />
        <div>
          <p className="font-medium text-foreground">{title}</p>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      {action}
    </div>
  );
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join("") || "PN"
  );
}

function localPriceLabel(plan: { slug: string; priceUzs: number | null }) {
  const price = getPlanPriceUzs(plan);
  return price ? formatUzs(price) : undefined;
}

function formatBillingSource(source: string | undefined) {
  if (source === "STRIPE") return "Stripe";
  if (source === "MANUAL") return "Manual access";
  if (source === "PREPAID") return "Payme / Click (prepaid)";
  return "Free access";
}

function formatSubscriptionStatus(status: string) {
  switch (status) {
    case "ACTIVE":
      return "Active";
    case "TRIALING":
      return "Trialing";
    case "PAST_DUE":
      return "Payment past due";
    case "CANCELED":
      return "Canceled";
    case "EXPIRED":
      return "Expired";
    default:
      return status;
  }
}

function formatPaymentStatus(status: string) {
  switch (status) {
    case "PAID":
      return "Paid";
    case "FAILED":
      return "Failed";
    case "REFUNDED":
      return "Refunded";
    default:
      return "Pending";
  }
}

function formatSubscriptionPeriod(subscription: {
  status: string;
  cancelAtPeriodEnd: boolean;
  currentPeriodEnd: Date | null;
  endedAt: Date | null;
}) {
  if (subscription.status === "PAST_DUE") {
    return "Payment is past due. Open Stripe billing to review the invoice or update the payment method. Access may remain limited until Stripe confirms recovery.";
  }
  if (subscription.status === "CANCELED" || subscription.status === "EXPIRED") {
    const ended = subscription.endedAt ?? subscription.currentPeriodEnd;
    return ended
      ? `This subscription ended on ${formatDate(ended)}.`
      : "This subscription is no longer active.";
  }
  if (subscription.cancelAtPeriodEnd) {
    return subscription.currentPeriodEnd
      ? `Cancellation is scheduled. Confirmed access is currently scheduled to end on ${formatDate(subscription.currentPeriodEnd)}.`
      : "Cancellation is scheduled. Open Stripe billing for the effective date.";
  }
  return subscription.currentPeriodEnd
    ? `The current billing period ends on ${formatDate(subscription.currentPeriodEnd)}.`
    : "No billing-period end date is currently recorded.";
}
