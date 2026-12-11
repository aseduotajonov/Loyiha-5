import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { RegisterForm } from "@/components/auth/register-form";
import { GoogleSignIn } from "@/components/auth/google-sign-in";
import { authOptions, isGoogleAuthEnabled } from "@/lib/auth";
import { getSafePostAuthPath } from "@/lib/safe-redirect";

export const metadata: Metadata = { title: "Create account" };

export const dynamic = "force-dynamic";
type RegisterPageProps = {
  searchParams?: Promise<{ callbackUrl?: string }>;
};

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const session = await getServerSession(authOptions);
  const params = await searchParams;
  const callbackUrl = getSafePostAuthPath(params?.callbackUrl, null);

  if (session?.user?.id) {
    if (session.user.role === "ADMIN") redirect(callbackUrl ?? "/admin");
    if (!session.user.onboardingCompleted) {
      redirect(
        callbackUrl
          ? `/onboarding?callbackUrl=${encodeURIComponent(callbackUrl)}`
          : "/onboarding",
      );
    }
    redirect(callbackUrl ?? "/dashboard");
  }

  return (
    <AuthShell
      title="Create account"
      description="Free to start. It takes less than a minute."
    >
      {isGoogleAuthEnabled() ? (
        <div className="mb-4">
          <GoogleSignIn label="Sign up with Google" />
        </div>
      ) : null}
      <RegisterForm />
    </AuthShell>
  );
}
