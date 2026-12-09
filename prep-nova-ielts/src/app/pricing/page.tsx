import type { Metadata } from "next";
import { visiblePlanFeatures } from "@/constants/speaking";
import Link from "next/link";
import { ArrowRight, CheckCircle2, LockKeyhole, Sparkles } from "lucide-react";
import { getServerSession } from "next-auth";
import { CheckoutButton } from "@/components/billing/checkout-button";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  formatBillingInterval,
  formatPlanFeature,
  formatPlanPrice,
  isRecurringBillingInterval,
} from "@/constants/billing";
import { authOptions } from "@/lib/auth";
import { getPublicSiteConfiguration, isPaidCheckoutAvailable } from "@/lib/public-site";
import {
  getActivePlans,
  getManageableStripeSubscription,
  getSubscriptionAccess,
} from "@/lib/subscription";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Compare PrepNova Free, Basic, and Premium IELTS practice plans, limits, and included learning tools.",
};

type PricingPageProps = {
  searchParams: Promise<{ required?: string; plan?: string }>;
};

export default async function PricingPage({ searchParams }: PricingPageProps) {
  const [session, plans, query] = await Promise.all([
    getServerSession(authOptions),
    getActivePlans(),
    searchParams,
  ]);
  const [access, manageableStripeSubscription] = session?.user?.id
    ? await Promise.all([
        getSubscriptionAccess(session.user.id),
        getManageableStripeSubscription(session.user.id),
      ])
    : [null, null];
  const publicSite = getPublicSiteConfiguration();
  const checkoutAvailable = isPaidCheckoutAvailable(publicSite);

  return (
    <div>
      <PageHeader
        eyebrow="Pricing"
        title="Choose the preparation depth you need"
        description="Start with limited practice, then unlock review tools, advanced analysis, and higher AI usage as your exam approaches."
      />
      <section className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        {query.required ? (
          <div className="flex items-start gap-3 rounded-xl border border-information/25 bg-information-subtle p-4 text-sm text-foreground">
            <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            That feature is not included in your current plan. Choose a plan below to unlock it.
          </div>
        ) : null}
        {!checkoutAvailable ? (
          <div
            className="rounded-xl border border-warning/25 bg-warning-subtle p-4 text-sm text-warning"
            role="status"
          >
            Paid checkout is temporarily unavailable. The Free plan remains available.
          </div>
        ) : null}

        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <Card
              key={plan.id}
              id={`plan-${plan.slug}`}
              className={`relative h-full overflow-hidden ${
                plan.isPopular
                  ? "border-primary bg-gradient-to-br from-[#101828] via-[#172554] to-primary text-white shadow-lifted"
                  : "bg-white"
              } ${query.plan === plan.slug ? "ring-2 ring-primary ring-offset-2" : ""}`}
            >
              {plan.isPopular ? (
                <span className="absolute right-4 top-4 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-primary">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Regular practice
                </span>
              ) : null}
              <CardHeader className="pr-24">
                <CardTitle className={plan.isPopular ? "text-white" : "text-foreground"}>
                  {plan.name}
                </CardTitle>
                <CardDescription
                  className={plan.isPopular ? "text-white/70" : "text-muted-foreground"}
                >
                  {plan.description}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-5">
                <p
                  className={`text-4xl font-semibold tracking-tight ${plan.isPopular ? "text-white" : "text-foreground"}`}
                >
                  {formatPlanPrice(plan.priceCents, plan.currency)}
                  <span
                    className={`text-sm font-normal ${
                      plan.isPopular ? "text-white/60" : "text-muted-foreground"
                    }`}
                  >
                    {" "}
                    {plan.interval === "LIFETIME"
                      ? ` one-time · ${plan.currency}`
                      : ` / ${formatBillingInterval(plan.interval)} · ${plan.currency}`}
                  </span>
                </p>
                <ul
                  className={`grid gap-3 text-sm ${plan.isPopular ? "text-white/80" : "text-muted-foreground"}`}
                >
                  {visiblePlanFeatures(plan.features).map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          plan.isPopular ? "text-[#b9c7ff]" : "text-primary"
                        }`}
                      />
                      <span>{formatPlanFeature(feature)}</span>
                    </li>
                  ))}
                </ul>
                {plan.slug === "free" ? (
                  <Button asChild variant="outline" className="w-full">
                    <Link href={session ? "/dashboard" : "/register"}>
                      {access?.plan.slug === "free" ? "Current plan" : "Start free"}
                    </Link>
                  </Button>
                ) : plan.slug === "basic" || plan.slug === "premium" ? (
                  <div>
                    <CheckoutButton
                      planSlug={plan.slug}
                      authenticated={Boolean(session?.user?.id)}
                      currentPlanSlug={access?.plan.slug}
                      contrastOnDark={plan.isPopular}
                      checkoutAvailable={checkoutAvailable && plan.interval !== "LIFETIME"}
                      manageExistingSubscription={Boolean(manageableStripeSubscription)}
                      priceLabel={formatPlanPrice(plan.priceCents, plan.currency)}
                      intervalLabel={formatBillingInterval(plan.interval)}
                      recurring={isRecurringBillingInterval(plan.interval)}
                    />
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ))}
        </div>
        <div className="grid gap-4 rounded-2xl border border-border bg-white p-6 text-sm leading-6 text-muted-foreground shadow-card md:grid-cols-[1fr_auto] md:items-center">
          <div className="grid gap-1">
            <p>
              Stripe processes paid checkout and confirms the final total before payment. Recurring
              plans renew at the interval shown until canceled through Stripe billing.
            </p>
            <p>
              Usage limits marked “per month” reset at the start of each calendar month. Taxes,
              discounts, cancellation timing, and any refund eligibility are not estimated on this
              page.
            </p>
            <p>
              Review the{" "}
              <Link className="font-medium text-primary hover:underline" href="/terms">
                Terms
              </Link>{" "}
              or{" "}
              <Link className="font-medium text-primary hover:underline" href="/contact">
                contact support
              </Link>{" "}
              before purchasing if you need clarification.
            </p>
          </div>
          <Button asChild variant="outline">
            <Link href="/tests/diagnostic">
              Try free diagnostic
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
