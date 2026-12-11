import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { authOptions, isGoogleAuthEnabled } from "@/lib/auth";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Log in" };

export const dynamic = "force-dynamic";
type LoginPageProps = {
  searchParams?: Promise<{ callbackUrl?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getServerSession(authOptions);
  const params = await searchParams;
  const callbackUrl = getSafePostAuthPath(params?.callbackUrl, null);

  if (session?.user?.id) {
    if (session.user.role === "ADMIN") redirect(callbackUrl ?? "/admin");
    if (!session.user.onboardingCompleted) {
      redirect(toOnboardingUrl(callbackUrl));
    }
    redirect(callbackUrl ?? "/dashboard");
  }

  return (
    <AuthShell
      title="Login"
      description="Access your PrepNova IELTS workspace."
    >
      {isGoogleAuthEnabled() ? (
        <div className="mb-4">
          <GoogleSignIn />
        </div>
      ) : null}
      <LoginForm />
    </AuthShell>
  );
}

function toOnboardingUrl(callbackUrl: string | null) {
  if (
    callbackUrl === "/onboarding" ||
    callbackUrl?.startsWith("/onboarding?")
  ) {
    return callbackUrl;
  }
  return callbackUrl
    ? `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`
    : "/onboarding";
}
