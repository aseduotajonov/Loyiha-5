import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalDocument,
  LegalSection as PolicySection,
} from "@/components/marketing/legal-document";
import { PageHeader } from "@/components/marketing/page-header";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Refund policy",
  description: "PrepNova subscription cancellation and refund information.",
};

export default function RefundPolicyPage() {
  const { supportEmail } = getPublicSiteConfiguration();
  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        align="left"
        eyebrow="Legal"
        title="Refund policy"
        description="How cancellation, access, and refund requests are handled for PrepNova subscriptions."
      />
      <LegalDocument
        sections={[
          "Before purchasing",
          "Cancellation",
          "Refund requests",
          "Duplicate or incorrect charges",
        ]}
      >
        <PolicySection title="Before purchasing">
          Review the plan price, billing interval, included usage limits,
          renewal behavior, and final Stripe checkout total before confirming
          payment.
        </PolicySection>
        <PolicySection title="Cancellation">
          Recurring subscriptions can be canceled through the Billing area.
          Unless a payment provider or applicable law requires otherwise, access
          normally continues until the end of the paid billing period.
        </PolicySection>
        <PolicySection title="Refund requests">
          Refund eligibility depends on the payment status, timing, service
          usage, applicable law, and the terms presented at purchase. PrepNova
          does not promise an automatic refund for partially used billing
          periods.
        </PolicySection>
        <PolicySection title="Duplicate or incorrect charges">
          Contact support promptly with the invoice or receipt reference. Do not
          send complete card details or account passwords.
        </PolicySection>
        <p className="rounded-xl border border-border bg-background p-5">
          Questions about a payment should be sent through the{" "}
          <Link
            href="/contact"
            className="font-semibold text-primary hover:underline"
          >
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
      </LegalDocument>
    </div>
  );
}
