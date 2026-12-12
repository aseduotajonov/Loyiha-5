import type { Metadata } from "next";
import { HelpCenter } from "@/components/student/help-center";
import { StudentShell } from "@/components/student/student-shell";
import { faqs } from "@/constants/marketing";
import { getPublicSiteConfiguration } from "@/lib/public-site";
import { requireAuth } from "@/lib/rbac";

export const metadata: Metadata = { title: "Help" };

export default async function HelpPage() {
  await requireAuth("/help");
  const configuration = getPublicSiteConfiguration();
  return (
    <StudentShell
      title="Help Center"
      description="Find verified answers and truthful support options for PrepNova."
    >
      <HelpCenter
        faqs={faqs.map((faq) => ({
          question: faq.question,
          answer: faq.answer,
        }))}
        supportEmail={configuration.supportEmail}
      />
    </StudentShell>
  );
}
