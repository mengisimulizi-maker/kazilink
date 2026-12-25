import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Choose a new password" subtitle="Your reset link is valid for one hour.">
      <ResetPasswordForm token={token ?? ""} />
    </AuthShell>
  );
}