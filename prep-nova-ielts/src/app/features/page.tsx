import type { Metadata } from "next";
import Link from "next/link";
import {
  Brain,
  CheckCircle2,
  ClipboardList,
  Headphones,
  LineChart,
  Mic2,
  PenTool,
} from "lucide-react";
import { PageHeader } from "@/components/marketing/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata: Metadata = {
  title: "IELTS practice features",
  description:
    "Explore PrepNova skill practice, study planning, feedback, review, and progress tools.",
};

const features = [
  {
    title: "Skill Practice",
    description: "Train Listening, Reading, Writing, and Speaking with focused IELTS-style tasks.",
    icon: Headphones,
  },
  {
    title: "AI Writing Checker",
    description: "Review essays with structured criteria and revision guidance.",
    icon: PenTool,
  },
  {
    title: "AI Speaking Partner",
    description: "Practice prompt-based answers and review speaking transcripts.",
    icon: Mic2,
  },
  {
    title: "Multi-skill simulations",
    description:
      "Combine several skill tasks in a timed study session without presenting it as an official test.",
    icon: ClipboardList,
  },
  {
    title: "Study Planning",
    description: "Plan daily work around your target band, weak skill, and exam date.",
    icon: Brain,
  },
  {
    title: "Progress Analytics",
    description: "Track results, mistakes, vocabulary, and readiness signals.",
    icon: LineChart,
  },
] as const;

export default function FeaturesPage() {
  return (
    <div className="bg-white">
      <PageHeader
        eyebrow="Features"
        title="A complete IELTS preparation workflow"
        description="PrepNova IELTS brings diagnostics, practice, AI review, planning, and analytics into one academic preparation system."
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button asChild>
            <Link href="/tests/diagnostic">Take the free diagnostic</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/pricing">Pricing</Link>
          </Button>
        </div>
      </PageHeader>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-3 lg:px-8">
        {features.map((feature) => (
          <Card key={feature.title} className="h-full">
            <CardHeader>
              <div className="flex h-11 w-11 items-center justify-center rounded-md bg-secondary text-primary">
                <feature.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <CardTitle>{feature.title}</CardTitle>
              <CardDescription>{feature.description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </section>
      <section className="border-t border-border bg-muted px-4 py-14 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-4xl gap-4">
          {["Diagnostic first", "Daily study rhythm", "Review and improve"].map((item) => (
            <div key={item} className="flex gap-3 rounded-lg border border-border bg-white p-5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <p className="font-medium text-foreground">{item}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
