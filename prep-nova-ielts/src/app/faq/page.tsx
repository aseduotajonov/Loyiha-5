import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, MessageCircleQuestion, Plus } from "lucide-react";
import { PageHeader } from "@/components/marketing/page-header";
import { faqs } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "Help and frequently asked questions",
  description: "Answers about PrepNova practice, Free-plan access, AI feedback, and independence.",
};

export default function FaqPage() {
  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        eyebrow="FAQ"
        title="Questions,"
        highlight="answered."
        description="Everything about practice, plans, AI feedback, and how PrepNova works."
      />

      <section className="px-5 py-16 sm:px-6 lg:px-8 lg:py-20">
        <div className="mx-auto grid max-w-[1100px] gap-10 lg:grid-cols-[1fr_300px] lg:gap-14">
          <div className="divide-y divide-border border-y border-border">
            {faqs.map((faq, index) => (
              <details key={faq.question} className="group py-6" open={index === 0}>
                <summary className="flex cursor-pointer list-none items-start gap-4 marker:content-none [&::-webkit-details-marker]:hidden">
                  <span className="mt-0.5 w-7 shrink-0 text-sm font-bold tabular-nums text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="flex-1 text-[17px] font-semibold leading-7 text-foreground">
                    {faq.question}
                  </span>
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition group-open:rotate-45 group-open:border-primary group-open:bg-primary group-open:text-white">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </span>
                </summary>
                <p className="ml-11 mt-3 max-w-2xl pr-12 text-[15px] leading-7 text-muted-foreground">
                  {faq.answer}
                </p>
              </details>
            ))}
          </div>

          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="pn-learner-hero pn-tone-teal rounded-[28px] p-7">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10">
                <MessageCircleQuestion className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-6 text-xl font-bold tracking-[-0.02em]">
                Still have a question?
              </p>
              <p className="mt-2 text-sm leading-6 text-white/65">
                Reach out and we will point you in the right direction.
              </p>
              <Link
                href="/contact"
                className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-surface px-4 text-sm font-semibold text-foreground transition hover:bg-white/90"
              >
                Contact support
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
