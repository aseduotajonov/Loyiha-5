import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About",
  description:
    "Learn how PrepNova connects IELTS practice, feedback, review, and study planning for independent learners.",
};

export default function AboutPage() {
  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="About"
        title="PrepNova IELTS helps students prepare with structure"
        description="PrepNova connects baseline diagnostics, focused practice, feedback, and progress tracking in one independent study workspace."
      >
        <Button asChild>
          <Link href="/features">Explore features</Link>
        </Button>
      </PageHeader>
      <section className="mx-auto grid max-w-4xl gap-6 px-4 py-14 text-base leading-8 text-muted-foreground sm:px-6 lg:px-8">
        <p>
          PrepNova IELTS is designed for learners who want a practical preparation path before exam
          day. It combines skill practice, mock testing, AI-assisted feedback, and study planning in
          one workspace.
        </p>
        <p>
          The current learner experience is designed for self-study. Administrative tools support
          publishing and managing practice content; PrepNova does not claim to provide an official
          IELTS test, certified score, or teacher-led course.
        </p>
      </section>
    </div>
  );
}
