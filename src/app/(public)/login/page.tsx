import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";
import { dashboardPath } from "@/lib/roles";

export const metadata: Metadata = { title: "Sign in", description: "Sign in to your KaziLink account." };

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect(dashboardPath(user.role));
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your account to continue.">
      <LoginForm />
    </AuthShell>
  );
}