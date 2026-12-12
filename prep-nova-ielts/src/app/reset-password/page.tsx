import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Reset password" };

type ResetPasswordPageProps = {
  searchParams?: Promise<{
    email?: string;
    token?: string;
    callbackUrl?: string;
  }>;
};

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;

  return (
    <AuthShell title="Reset password" description="Set a new password for your account.">
      <ResetPasswordForm
        email={params?.email}
        token={params?.token}
        callbackUrl={params?.callbackUrl}
      />
    </AuthShell>
  );
}
