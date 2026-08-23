import type { Metadata } from "next";
import { PageHeader } from "@/components/marketing/page-header";
import { disclaimerText } from "@/constants/marketing";

export const metadata: Metadata = {
  title: "IELTS and score disclaimer",
  description:
    "PrepNova is an independent preparation tool; its estimates and feedback are not official IELTS results.",
};

export default function DisclaimerPage() {
  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="Disclaimer"
        title="Independent IELTS preparation platform"
        description={disclaimerText}
      />
      <section className="mx-auto grid max-w-4xl gap-6 px-4 py-14 text-base leading-8 text-muted-foreground sm:px-6 lg:px-8">
        <p>
          PrepNova IELTS is an educational preparation tool. Any scores, bands, analytics, or AI
          feedback shown in the product are study aids, may contain errors, and are not official
          IELTS scores.
        </p>
        <p>
          IELTS is jointly owned by the British Council, IDP: IELTS Australia, and Cambridge
          English. PrepNova IELTS does not claim endorsement, sponsorship, or official status from
          these organizations.
        </p>
      </section>
    </div>
  );
}
