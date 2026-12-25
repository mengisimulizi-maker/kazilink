import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { SandboxCheckout } from "@/components/pay";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function PayPage({ params }: { params: Promise<{ reference: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { reference } = await params;
  return <SandboxCheckout reference={reference} />;
}