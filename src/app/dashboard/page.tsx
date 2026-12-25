import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { SeekerDashboard } from "@/components/dashboard/seeker";

export const metadata: Metadata = { title: "My dashboard", robots: { index: false } };

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user.isActive) redirect("/login");
  if (user.role === "employer") redirect("/employer");
  if (user.role === "admin") redirect("/admin");
  const { tab } = await searchParams;
  return (
    <SeekerDashboard
      user={{
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        emailVerified: user.emailVerified,
        membershipActive: user.membershipActive,
      }}
      initialTab={tab ?? "overview"}
    />
  );
}