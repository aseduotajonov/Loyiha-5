import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/marketing/legal-document";
import { PageHeader } from "@/components/marketing/page-header";
import { disclaimerText } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "IELTS and score disclaimer",
  description:
    "PrepNova is an independent preparation tool; its estimates and feedback are not official IELTS results.",
};

export default function DisclaimerPage() {
  return (
    <div className="bg-surface dark:bg-background">
      <PageHeader
        align="left"
        eyebrow="Disclaimer"
        title="Independent IELTS preparation platform"
        description={disclaimerText}
      />
      <LegalDocument sections={["Scores and feedback", "Trademarks and affiliation"]}>
        <LegalSection title="Scores and feedback">
          <p>
            PrepNova IELTS is an educational preparation tool. Any scores, bands, analytics, or AI
            feedback shown in the product are study aids, may contain errors, and are not official
            IELTS scores.
          </p>
        </LegalSection>
        <LegalSection title="Trademarks and affiliation">
          <p>
            IELTS is jointly owned by the British Council, IDP: IELTS Australia, and Cambridge
            English. PrepNova IELTS does not claim endorsement, sponsorship, or official status from
            these organizations.
          </p>
        </LegalSection>
      </LegalDocument>
    </div>
  );
}
