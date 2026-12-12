import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalDocument,
  LegalSection,
} from "@/components/marketing/legal-document";
import { PageHeader } from "@/components/marketing/page-header";
import { disclaimerText } from "@/constants/marketing";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Terms of use",
  description:
    "Terms governing accounts, practice content, AI-assisted feedback, and billing.",
};

export default function TermsPage() {
  const { legalEffectiveDate, legalOperatorName, supportEmail } =
    getPublicSiteConfiguration();

  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        align="left"
        eyebrow="Terms"
        title="Terms of use"
        description="These terms explain the rules for using PrepNova IELTS, including practice results, account responsibilities, and paid subscriptions."
      />
      <LegalDocument
        sections={[
          "Using the service",
          "Practice results and AI-assisted feedback",
          "Subscriptions and payment",
          "Availability and changes",
          "Contact",
        ]}
        operatorName={legalOperatorName}
        effectiveDate={legalEffectiveDate}
      >
        <LegalSection title="Using the service">
          <p>
            You must provide accurate account information, keep your credentials
            secure, and use PrepNova only for lawful personal learning or
            authorized administration. Do not attempt to disrupt the service,
            access another person&apos;s account, or copy and redistribute
            protected test content without permission.
          </p>
        </LegalSection>

        <LegalSection title="Practice results and AI-assisted feedback">
          <p>
            Practice scores, band estimates, analytics, study recommendations,
            and AI-assisted feedback are educational aids. They may be
            incomplete or inaccurate and do not guarantee an official IELTS
            score, admission, scholarship, employment, or immigration outcome.
          </p>
          <p>{disclaimerText}</p>
        </LegalSection>

        <LegalSection title="Subscriptions and payment">
          <p>
            Paid plans use Stripe-hosted checkout. The plan, billing interval,
            currency, and final amount shown at checkout apply to the purchase.
            Subscription access changes only after PrepNova receives
            confirmation from Stripe. Active subscribers can open Billing to
            manage their subscription.
          </p>
          <p>
            Cancellation and refund rights depend on the terms shown at purchase
            and applicable law. Contact support before purchasing if you need
            clarification about a charge or renewal.
          </p>
        </LegalSection>

        <LegalSection title="Availability and changes">
          <p>
            Features and usage limits can change as tests and plans are updated.
            Material changes to these terms should be reflected by a new
            effective date. Continued use after an updated version takes effect
            means the updated terms apply where permitted by law.
          </p>
        </LegalSection>

        <LegalSection title="Contact">
          {supportEmail ? (
            <p>
              Questions about these terms can be sent to{" "}
              <Link
                className="font-medium text-primary underline underline-offset-4"
                href={`mailto:${supportEmail}`}
              >
                {supportEmail}
              </Link>
              .
            </p>
          ) : (
            <p>
              Direct support and paid checkout are unavailable until verified
              service contact and operator details are published.
            </p>
          )}
        </LegalSection>
      </LegalDocument>
    </div>
  );
}
