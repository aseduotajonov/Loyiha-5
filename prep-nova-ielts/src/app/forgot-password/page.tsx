import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Forgot password" description="Create a secure password reset request.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}
