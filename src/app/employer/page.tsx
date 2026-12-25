import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { EmployerDashboard } from "@/components/dashboard/employer";

export const metadata: Metadata = { title: "Employer dashboard", robots: { index: false } };

export default async function EmployerPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.isActive) redirect("/login");
  if (user.role === "seeker") redirect("/dashboard");
  if (user.role === "admin") redirect("/admin");
  const { tab } = await searchParams;
  return (
    <EmployerDashboard
      user={{ fullName: user.fullName, email: user.email }}
      employer={user.employer}
      initialTab={tab ?? "overview"}
    />
  );
}