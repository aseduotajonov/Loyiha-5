import type { ReactNode } from "react";
import Image from "next/image";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PrepNovaIcon,
  prepnovaBrand,
  type PrepNovaIconName,
} from "@/components/prepnova/prepnova-assets";

type AuthShellProps = {
  title: string;
  description: string;
  children: ReactNode;
};

export function AuthShell({ title, description, children }: AuthShellProps) {
  const context = getAuthContext(title);

  return (
    <div className="mx-auto grid min-h-[80vh] w-full max-w-7xl gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[1.05fr_0.8fr] lg:px-8 lg:py-12">
      <div className="marketing-grid relative hidden overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary-subtle via-white to-reading-subtle p-10 lg:grid">
        <div
          className="absolute -left-16 -top-20 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="max-w-xl self-center">
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {context.eyebrow}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-foreground">
            {context.headline}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            {context.body}
          </p>
          <div className="mt-8 grid gap-3">
            {context.items.map((item) => (
              <div
                key={item.label}
                className="flex items-center gap-3 rounded-xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-primary">
                  <PrepNovaIcon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="font-semibold text-foreground">
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center">
        <Card className="w-full border-border shadow-lifted">
          <CardHeader className="border-b border-border bg-white">
            <Image
              src={prepnovaBrand.horizontal}
              alt="PrepNova"
              width={180}
              height={61}
              className="mb-4 h-auto w-40"
              priority
            />
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </CardHeader>
          <CardContent className="p-6">{children}</CardContent>
        </Card>
      </div>
    </div>
  );
}

function getAuthContext(title: string): {
  eyebrow: string;
  headline: string;
  body: string;
  items: Array<{ icon: PrepNovaIconName; label: string }>;
} {
  if (title === "Create account") {
    return {
      eyebrow: "Create your workspace",
      headline: "Save your practice and build a plan around your goal.",
      body: "Your account connects attempts, feedback, saved mistakes, and study preferences. Setup can be changed later.",
      items: [
        {
          icon: "headphones",
          label: "Keep test attempts and drafts connected",
        },
        { icon: "writing", label: "Review criterion-based practice feedback" },
        {
          icon: "results",
          label: "Choose a useful next step from your evidence",
        },
      ],
    };
  }

  if (title === "Forgot password" || title === "Reset password") {
    return {
      eyebrow: "Recover access",
      headline: "Return to your saved preparation securely.",
      body: "Reset links expire and can be used once. Your attempts and study plan remain connected to your account.",
      items: [
        { icon: "headphones", label: "Your saved attempts remain available" },
        { icon: "writing", label: "Drafts and feedback stay linked" },
        { icon: "results", label: "Continue from your learner workspace" },
      ],
    };
  }

  return {
    eyebrow: "Welcome back",
    headline: "Continue from the task and question you last saved.",
    body: "Sign in to resume attempts, review feedback, and use the plan connected to your IELTS goal.",
    items: [
      { icon: "headphones", label: "Resume Listening and Reading attempts" },
      { icon: "writing", label: "Return to Writing and Speaking practice" },
      {
        icon: "results",
        label: "See progress, priorities, and your study plan",
      },
    ],
  };
}
