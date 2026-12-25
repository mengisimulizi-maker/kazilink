import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { PaymentResult } from "@/components/pay";

export const metadata: Metadata = { title: "Payment result", robots: { index: false } };

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const { ref } = await searchParams;
  if (!ref) redirect("/dashboard?tab=membership");
  return <PaymentResult reference={ref} />;
}