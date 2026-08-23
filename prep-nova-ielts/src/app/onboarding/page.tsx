import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { authOptions } from "@/lib/auth";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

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
    <main className="mx-auto flex w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <Card className="w-full">
        <CardHeader>
          <CardTitle>Set up your study path</CardTitle>
          <CardDescription>Three short steps. Every answer can be changed later.</CardDescription>
        </CardHeader>
        <CardContent>
          <OnboardingForm callbackUrl={callbackUrl ?? undefined} />
        </CardContent>
      </Card>
    </main>
  );
}
