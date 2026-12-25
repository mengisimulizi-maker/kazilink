import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { RegisterForm } from "@/components/forms";
import { AuthShell } from "@/components/auth-shell";
import { dashboardPath } from "@/lib/roles";

export const metadata: Metadata = {
  title: "Create your free account",
  description: "Register free as a job seeker or employer. Unlock yearly job access.",
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect(dashboardPath(user.role));
  const { type } = await searchParams;
  return (
    <AuthShell
      title="Create your account"
      subtitle="Free to join. Unlock yearly access."
    >
      <RegisterForm initialRole={type === "employer" ? "employer" : "seeker"} />
    </AuthShell>
  );
}