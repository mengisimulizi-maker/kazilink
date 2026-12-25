import type { Metadata } from "next";
import { VerifyEmailClient } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";

export const metadata: Metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Email verification" subtitle="Securing your account.">
      <VerifyEmailClient token={token ?? ""} />
    </AuthShell>
  );
}