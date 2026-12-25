import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, BellRing, Bookmark, CalendarDays, CheckCircle2, FileText, Lock, ShieldCheck, Smartphone, Wallet, XCircle } from "lucide-react";
import { getSettings, feeOf } from "@/lib/settings";
import { getSessionUser } from "@/lib/auth";
import { Badge } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Pricing — yearly access",
  description: "KaziLink gives you yearly access to verified jobs.",
};

export default async function PricingPage() {
  const settings = await getSettings();
  const fee = feeOf(settings);
  const user = await getSessionUser();

  return (
    <>
      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="hero-glow pointer-events-none absolute -top-28 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 right-[18%] h-[150%] w-[300px] rotate-[18deg]" />
        <div className="hero-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-24" />
        <div className="container-x relative py-10 text-center sm:py-12">
          <Badge tone="solid" className="border border-white/20 bg-white/10">
            <CalendarDays className="h-3.5 w-3.5" /> Yearly membership
          </Badge>
          <h1 className="mx-auto mt-3 max-w-2xl text-balance font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            Everything you need. <span className="text-white/50">Yearly access.</span>
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/90 sm:text-base">
            Registration is free. <span className="text-white/50">Yearly access</span> unlocks the verified jobs platform.
          </p>
          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-5 py-2 text-sm font-bold backdrop-blur">
            <Wallet className="h-4 w-4" /> {settings.currency} {fee.toLocaleString()} · <span className="text-white/50">yearly access</span>
          </div>
        </div>
      </section>
      <div className="container-x pb-12 pt-9">
      <div className="mx-auto grid max-w-4xl gap-6 lg:grid-cols-2">
        {/* Free */}
        <div className="card flex flex-col p-7">
          <h2 className="text-sm font-bold uppercase tracking-[0.16em] text-navy/80">Free account</h2>
          <div className="mt-3 font-display text-4xl font-extrabold tracking-tight text-navy">TZS 0</div>
          <p className="mt-1 text-xs font-medium text-navy/85">Free forever</p>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm">
            {[
              [true, "Create your professional profile"],
              [true, "Upload your CV & documents"],
              [true, "Browse job previews & search"],
              [true, "See categories and companies"],
              [false, "Full job descriptions & requirements"],
              [false, "Apply to jobs"],
              [false, "Save jobs & share listings"],
              [false, "Email + dashboard job alerts"],
            ].map(([ok, label]) => (
              <li key={label as string} className={`flex items-start gap-2.5 ${ok ? "" : "text-navy/85"}`}>
                {ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                {label}
              </li>
            ))}
          </ul>
          <div className="mt-6 border-t border-navy/5 pt-5">
            <Link href={user ? "/dashboard" : "/register"} className="btn-outline btn-lg w-full">
              {user ? "My dashboard" : "Register free"}
            </Link>
          </div>
        </div>

        {/* Yearly access */}
        <div className="hero-grid relative flex flex-col overflow-hidden rounded-2xl bg-navy p-7 text-white shadow-[0_20px_50px_-12px_rgba(20,43,79,.45)] ring-1 ring-white/10">
          <Badge tone="solid" className="absolute top-5 right-5 border border-white/25 bg-white/10 text-white/50">
            <CalendarDays className="h-3 w-3" /> Yearly
          </Badge>
          <h2 className="text-sm font-bold uppercase tracking-wider text-white/50">Yearly access</h2>
          <div className="mt-3 font-display text-4xl font-extrabold tracking-tight">
            {settings.currency} {fee.toLocaleString()}
          </div>
          <p className="mt-1 text-xs font-medium text-white/50">Yearly access</p>
          <ul className="mt-5 flex-1 space-y-2.5 text-sm text-white/85">
            {[
              "Every verified job, fully unlocked",
              "One-click applications with your CV",
              "Application status tracking",
              "Save & share opportunities",
              "Immediate, daily or weekly job alerts",
              "New-job emails the moment jobs publish",
              "All future features included",
            ].map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> {t}
              </li>
            ))}
          </ul>
          <Link
            href={user ? "/dashboard?tab=membership" : "/register"}
            className="btn-white btn-lg mt-6 w-full"
          >
            <Lock className="h-4 w-4" /> Unlock job updates <ArrowRight className="h-4 w-4" />
          </Link>
          <p className="mt-3 text-center text-xs text-white/80">
            Pay with M-Pesa · Airtel Money · Mixx by Yas · HaloPesa
          </p>
        </div>
      </div>

      {/* How payment works */}
      <section className="mx-auto mt-12 max-w-4xl">
        <h2 className="text-center text-xl font-bold">How <span className="text-navy/50">yearly access</span> works</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { Icon: Smartphone, t: "1. Choose mobile money", d: "Pick your network and enter your payment phone number from your dashboard." },
            { Icon: ShieldCheck, t: "2. Gateway verifies", d: "Approve the prompt on your phone. The gateway confirms the transaction directly with our server — never via your browser." },
            { Icon: Wallet, t: "3. Access activates", d: "Your yearly membership activates automatically and a receipt lands in your payment history." },
          ].map((s) => (
            <div key={s.t} className="card p-5">
              <s.Icon className="h-6 w-6 text-navy" />
              <h3 className="mt-3 text-sm font-bold">{s.t}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-navy/85">{s.d}</p>
            </div>
          ))}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { Icon: FileText, t: "Receipts & history", d: "Every transaction has a unique reference you can quote to support." },
            { Icon: BellRing, t: "Alert preferences", d: "Immediate, daily digest or weekly digest — configurable anytime." },
            { Icon: Bookmark, t: "Refund protection", d: "See our transparent refund policy for the conditions that protect you." },
          ].map((s) => (
            <div key={s.t} className="flex gap-3 rounded-xl border border-navy/10 bg-white p-4">
              <s.Icon className="mt-0.5 h-4 w-4 shrink-0 text-navy/85" />
              <div>
                <div className="text-xs font-bold">{s.t}</div>
                <div className="mt-0.5 text-xs text-navy/80">{s.d}</div>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-6 text-center text-xs text-navy/85">
          Questions about billing? Read the <Link href="/refunds" className="link">refund policy</Link> or{" "}
          <Link href="/contact" className="link">contact support</Link>.
        </p>
      </section>
      </div>
    </>
  );
}