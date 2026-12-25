import Link from "next/link";
import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { db } from "@/db";
import { faqs } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { PageHero } from "@/components/page-hero";
import { Reveal } from "@/components/motion";
import { demoFaqs } from "@/lib/demo-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Frequently asked questions",
  description: "Answers about pricing, payment methods, employer verification, job alerts and refunds.",
};

export default async function FaqPage() {
  let rows: { id: number; question: string; answer: string }[] = [];
  try {
    rows = await db.select().from(faqs).where(eq(faqs.isActive, true)).orderBy(asc(faqs.sortOrder));
  } catch (err) {
    console.warn("[faq] DB unavailable, rendering demo FAQ list:", (err as Error)?.message ?? err);
    rows = demoFaqs;
  }
  return (
    <div>
      <PageHero
        eyebrow="Help centre"
        title="Frequently asked questions"
        subtitle="Everything about access, verification, alerts and refunds — answered plainly."
      >
        <Link
          href="/contact"
          className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/8 px-4 py-2 text-xs font-semibold text-white/85 backdrop-blur transition-colors hover:border-white/45 hover:text-white"
        >
          <MessageSquare className="h-3.5 w-3.5" /> Can&apos;t find your answer? Contact support →
        </Link>
      </PageHero>

      <div className="container-x max-w-3xl py-10">
        <div className="space-y-3">
          {rows.map((f, i) => (
            <Reveal key={f.id} delay={i * 50}>
              <details className="card group p-5 open:border-navy/25">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold [&::-webkit-details-marker]:hidden">
                  {f.question}
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-navy/5 text-navy/85 transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-navy/80">{f.answer}</p>
              </details>
            </Reveal>
          ))}
          {rows.length === 0 && (
            <p className="card p-6 text-center text-sm text-navy/85">FAQs are being updated. Please check back soon.</p>
          )}
        </div>
      </div>
    </div>
  );
}