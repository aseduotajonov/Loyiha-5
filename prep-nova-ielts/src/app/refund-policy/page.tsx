import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/marketing/page-header";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Refund policy",
  description: "PrepNova subscription cancellation and refund information.",
};

export default function RefundPolicyPage() {
  const { supportEmail } = getPublicSiteConfiguration();
  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="Legal"
        title="Refund policy"
        description="How cancellation, access, and refund requests are handled for PrepNova subscriptions."
      />
      <article className="mx-auto grid max-w-3xl gap-8 px-4 py-14 text-sm leading-7 text-muted-foreground sm:px-6 lg:px-8">
        <PolicySection title="Before purchasing">
          Review the plan price, billing interval, included usage limits, renewal behavior, and
          final Stripe checkout total before confirming payment.
        </PolicySection>
        <PolicySection title="Cancellation">
          Recurring subscriptions can be canceled through the Billing area. Unless a payment
          provider or applicable law requires otherwise, access normally continues until the end of
          the paid billing period.
        </PolicySection>
        <PolicySection title="Refund requests">
          Refund eligibility depends on the payment status, timing, service usage, applicable law,
          and the terms presented at purchase. PrepNova does not promise an automatic refund for
          partially used billing periods.
        </PolicySection>
        <PolicySection title="Duplicate or incorrect charges">
          Contact support promptly with the invoice or receipt reference. Do not send complete card
          details or account passwords.
        </PolicySection>
        <p className="rounded-xl border border-border bg-background p-5">
          Questions about a payment should be sent through the{" "}
          <Link href="/contact" className="font-semibold text-primary hover:underline">
            contact page
          </Link>
          {supportEmail ? (
            <>
              {" "}
              or to{" "}
              <a
                className="font-semibold text-primary hover:underline"
                href={`mailto:${supportEmail}`}
              >
                {supportEmail}
              </a>
            </>
          ) : null}
          .
        </p>
      </article>
    </div>
  );
}

function PolicySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-xl font-semibold text-foreground">{title}</h2>
      <p className="mt-2">{children}</p>
    </section>
  );
}
