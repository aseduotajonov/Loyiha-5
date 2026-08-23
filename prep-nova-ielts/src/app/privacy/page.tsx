import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/marketing/page-header";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description:
    "How PrepNova IELTS handles account, learning, AI-feedback, storage, and payment data.",
};

export default function PrivacyPage() {
  const { legalEffectiveDate, legalOperatorName, supportEmail } = getPublicSiteConfiguration();

  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="Privacy"
        title="Privacy policy"
        description="This policy describes the data PrepNova uses to provide accounts, learning tools, feedback, progress tracking, and subscriptions."
      />
      <section className="mx-auto grid max-w-4xl gap-8 px-4 py-14 text-base leading-8 text-muted-foreground sm:px-6 lg:px-8">
        {legalOperatorName || legalEffectiveDate ? (
          <div className="rounded-lg border border-border bg-muted p-4 text-sm leading-6">
            {legalOperatorName ? <p>Service operator: {legalOperatorName}</p> : null}
            {legalEffectiveDate ? <p>Effective date: {legalEffectiveDate}</p> : null}
          </div>
        ) : null}

        <PolicySection title="Data collected">
          <p>
            PrepNova stores account details, onboarding preferences, test attempts and answers,
            study tasks, vocabulary, mistakes, writing and speaking submissions, feedback,
            subscription status, payment references, and notifications needed to provide the
            service.
          </p>
        </PolicySection>

        <PolicySection title="How data is used">
          <p>
            Data is used to authenticate accounts, save progress, score practice, generate study
            recommendations, provide requested feedback, enforce plan limits, process subscriptions,
            prevent abuse, and diagnose service errors.
          </p>
        </PolicySection>

        <PolicySection title="AI-assisted features">
          <p>
            When an AI-assisted feature is enabled, the writing, transcript, prompt, and limited
            context needed for that request may be sent to the configured AI provider. AI output is
            stored with the related submission so you can review it later. Do not submit sensitive
            personal information in practice answers.
          </p>
        </PolicySection>

        <PolicySection title="Payments and service providers">
          <p>
            Stripe hosts paid checkout and processes payment details; PrepNova stores payment and
            subscription references rather than full card numbers. Hosting, database, email,
            storage, and AI providers process only the information needed for their configured
            service.
          </p>
        </PolicySection>

        <PolicySection title="Security, retention, and requests">
          <p>
            Passwords are hashed before storage. Access controls and signed Stripe webhooks protect
            account and billing changes. Records are retained while needed to operate the account,
            meet security and billing obligations, and comply with applicable law.
          </p>
          {supportEmail ? (
            <p>
              To ask a privacy question or make a data request, email{" "}
              <Link
                className="font-medium text-primary underline underline-offset-4"
                href={`mailto:${supportEmail}`}
              >
                {supportEmail}
              </Link>
              . Verification may be required before account data is disclosed or changed.
            </p>
          ) : (
            <p>
              Direct privacy support and paid checkout are unavailable until a verified service
              contact is published.
            </p>
          )}
        </PolicySection>
      </section>
    </div>
  );
}

function PolicySection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-3" aria-labelledby={`privacy-${toId(title)}`}>
      <h2 id={`privacy-${toId(title)}`} className="text-xl font-semibold text-foreground">
        {title}
      </h2>
      {children}
    </section>
  );
}

function toId(value: string) {
  return value
    .toLowerCase()
    .replaceAll(/[^a-z0-9]+/g, "-")
    .replaceAll(/(^-|-$)/g, "");
}
