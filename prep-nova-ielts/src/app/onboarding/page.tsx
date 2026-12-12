import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { authOptions } from "@/lib/auth";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Get started" };

export const dynamic = "force-dynamic";
type OnboardingPageProps = {
  searchParams?: Promise<{ callbackUrl?: string }>;
};

export default async function OnboardingPage({ searchParams }: OnboardingPageProps) {
  const session = await getServerSession(authOptions);
  const params = await searchParams;
  const callbackUrl = getSafePostAuthPath(params?.callbackUrl, null);

  if (!session?.user?.id) {
    const onboardingUrl = callbackUrl
      ? `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : "/onboarding";
    redirect(`/login?callbackUrl=${encodeURIComponent(onboardingUrl)}`);
  }

  if (session.user.onboardingCompleted) {
    redirect(callbackUrl ?? "/dashboard");
  }

  return (
    <main className="pn-page-hero relative isolate w-full px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-16">
      <div className="relative mx-auto w-full max-w-xl">
        <div className="text-center">
          <p className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary-subtle/70 px-3 py-1 text-xs font-semibold text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Welcome to PrepNova
          </p>
          <h1 className="mx-auto mt-5 max-w-xl text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-4xl">
            Set up your{" "}
            <span className="pn-hero-gradient-text">study path</span>
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-muted-foreground sm:text-base">
            One quick step. You can change everything later in your profile.
          </p>
        </div>
        <div className="mt-8 rounded-[32px] border border-border bg-card p-6 shadow-[0_24px_60px_rgba(16,24,40,0.08)] sm:p-8 dark:shadow-none">
          <OnboardingForm callbackUrl={callbackUrl ?? undefined} />
        </div>
      </div>
    </main>
  );
}
