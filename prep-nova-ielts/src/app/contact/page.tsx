import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CreditCard, LifeBuoy, Mail } from "lucide-react";
import { PageHeader } from "@/components/marketing/page-header";
import { getPublicSiteConfiguration } from "@/lib/public-site";

export const metadata: Metadata = {
  title: "Contact and support",
  description: "Find configured support and self-service options for PrepNova IELTS.",
};

export default function ContactPage() {
  const { supportEmail } = getPublicSiteConfiguration();

  return (
    <div className="bg-white dark:bg-background">
      <PageHeader
        eyebrow="Contact"
        title="How can we"
        highlight="help?"
        description="Email us when direct support is available, or use the self-service options below."
      />

      <section className="px-5 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-[1100px] gap-5 lg:grid-cols-[1.15fr_1fr]">
          <div className="relative overflow-hidden rounded-[28px] bg-[#0d1530] p-8 text-white sm:p-10">
            <div
              className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-primary/45 blur-[80px]"
              aria-hidden="true"
            />
            <div className="relative">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/10">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 className="mt-10 text-2xl font-bold tracking-[-0.03em] sm:text-3xl">
                {supportEmail ? "Email support" : "Support status"}
              </h2>
              <p className="mt-3 max-w-sm text-[15px] leading-7 text-white/65">
                {supportEmail
                  ? "For account, privacy, or billing questions. Never send passwords or full card details."
                  : "Email support is currently unavailable. Please use the self-service options while we set it up."}
              </p>
              {supportEmail ? (
                <Link
                  href={`mailto:${supportEmail}`}
                  className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-5 font-semibold text-[#0d1530] transition hover:bg-white/90"
                >
                  {supportEmail}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <p
                  className="mt-8 inline-flex rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-white/75"
                  role="status"
                >
                  Self-service help is available below.
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-5">
            <SelfServiceLink
              href="/faq"
              icon={LifeBuoy}
              title="Help & FAQ"
              text="Answers about practice, plans, and AI feedback."
            />
            <SelfServiceLink
              href="/billing"
              icon={CreditCard}
              title="Manage billing"
              text="Update, cancel, or review your subscription."
            />
          </div>
        </div>
      </section>
    </div>
  );
}

function SelfServiceLink({
  href,
  icon: Icon,
  title,
  text,
}: {
  href: string;
  icon: typeof Mail;
  title: string;
  text: string;
}) {
  return (
    <Link
      href={href}
      prefetch={false}
      className="group flex items-center gap-5 rounded-[28px] border border-border bg-[#fbfbfd] p-6 transition duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-[0_20px_44px_rgba(16,24,40,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-8"
    >
      <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary-subtle text-primary">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold tracking-[-0.02em] text-foreground">
          {title}
        </span>
        <span className="mt-1 block text-sm leading-6 text-muted-foreground">
          {text}
        </span>
      </span>
      <ArrowRight
        className="h-5 w-5 shrink-0 text-muted-foreground transition group-hover:translate-x-1 group-hover:text-primary"
        aria-hidden="true"
      />
    </Link>
  );
}
