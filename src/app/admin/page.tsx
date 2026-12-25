import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AdminDashboard } from "@/components/dashboard/admin";

export const metadata: Metadata = { title: "Admin dashboard", robots: { index: false } };

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "admin") redirect(user.role === "employer" ? "/employer" : "/dashboard");
  const { tab } = await searchParams;
  return (
    <AdminDashboard
      user={{ fullName: user.fullName, email: user.email }}
      initialTab={tab ?? "overview"}
    />
  );
}