import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { faqs } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "Help and frequently asked questions",
  description: "Answers about PrepNova practice, Free-plan access, AI feedback, and independence.",
};

export default function FaqPage() {
  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="FAQ"
        title="Frequently asked questions"
        description="Answers about PrepNova IELTS, preparation flows, AI feedback, and product positioning."
      />
      <section className="mx-auto grid max-w-4xl gap-3 px-4 py-14 sm:px-6 lg:px-8">
        {faqs.map((faq) => (
          <details key={faq.question} className="rounded-lg border border-border bg-white p-5">
            <summary className="cursor-pointer font-semibold text-foreground">
              {faq.question}
            </summary>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">{faq.answer}</p>
          </details>
        ))}
      </section>
    </div>
  );
}
