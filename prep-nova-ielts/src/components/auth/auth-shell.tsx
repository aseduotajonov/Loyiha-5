import { SPEAKING_ENABLED } from "@/constants/speaking";
import type { ReactNode } from "react";
import { BrandLogo } from "@/components/prepnova/brand-logo";
import {
  PrepNovaIcon,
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
    <div className="mx-auto grid min-h-[80vh] w-full max-w-[1200px] gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[1fr_0.9fr] lg:gap-8 lg:px-8 lg:py-12">
      <div className="pn-learner-hero hidden rounded-[32px] p-12 lg:flex lg:flex-col">
        <div
          className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_70%_60%_at_70%_30%,#000_20%,transparent_70%)]"
          aria-hidden="true"
        />
        <div className="relative mt-auto max-w-lg">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[13px] font-semibold text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a9b8ff]" aria-hidden="true" />
            {context.eyebrow}
          </p>
          <p className="text-balance mt-6 text-[2.6rem] font-bold leading-[1.08] tracking-[-0.045em]">
            {context.headline}
          </p>
          <p className="mt-4 text-base leading-7 text-white/65">{context.body}</p>
          <ul className="mt-10 grid gap-3">
            {context.items.map((item) => (
              <li
                key={item.label}
                className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] p-3.5"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/10 text-white">
                  <PrepNovaIcon name={item.icon} className="h-5 w-5" />
                </span>
                <span className="text-[15px] font-semibold text-white/90">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex items-center">
        <div className="w-full rounded-[32px] border border-border bg-card p-7 shadow-[0_24px_60px_rgba(16,24,40,0.08)] dark:shadow-none sm:p-10">
          <BrandLogo width={180} height={61} priority className="w-36" />
          <h1 className="mt-8 text-3xl font-bold tracking-[-0.04em] text-foreground">
            {title}
          </h1>
          <p className="mt-2 text-[15px] leading-6 text-muted-foreground">
            {description}
          </p>
          <div className="mt-8">{children}</div>
        </div>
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
      eyebrow: "Create your account",
      headline: "Practise real IELTS tests and track your band.",
      body: "Your attempts, feedback and mistakes are saved in one place.",
      items: [
        { icon: "headphones", label: "Listening and Reading tests with instant scores" },
        { icon: "writing", label: "Writing feedback by IELTS criteria" },
        { icon: "results", label: "Progress and a study plan for your goal" },
      ],
    };
  }

  if (title === "Confirm your email") {
    return {
      eyebrow: "Almost there",
      headline: "Confirm your email to start practising.",
      body: "One click activates your account. Then sign in and take your first test.",
      items: [
        { icon: "headphones", label: "Listening and Reading tests with instant scores" },
        { icon: "writing", label: "Writing feedback by IELTS criteria" },
        { icon: "results", label: "Progress and a study plan for your goal" },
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
      {
        icon: "writing",
        label: SPEAKING_ENABLED
          ? "Return to Writing and Speaking practice"
          : "Return to your Writing drafts and feedback",
      },
      {
        icon: "results",
        label: "See progress, priorities, and your study plan",
      },
    ],
  };
}
