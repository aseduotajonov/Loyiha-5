import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { VerifyEmailPanel } from "@/components/auth/verify-email-panel";

export const metadata: Metadata = { title: "Verify email" };

export const dynamic = "force-dynamic";

type VerifyEmailPageProps = {
  searchParams?: Promise<{ email?: string; token?: string }>;
};

export default async function VerifyEmailPage({
  searchParams,
}: VerifyEmailPageProps) {
  const params = await searchParams;

  return (
    <AuthShell
      title="Confirm your email"
      description="Activate your PrepNova IELTS account."
    >
      <VerifyEmailPanel
        email={params?.email ?? ""}
        token={params?.token ?? ""}
      />
    </AuthShell>
  );
}
