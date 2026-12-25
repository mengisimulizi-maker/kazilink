import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a secure reset link.">
      <ForgotPasswordForm />
    </AuthShell>
  );
}