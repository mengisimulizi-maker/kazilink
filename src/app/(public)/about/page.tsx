import Link from "next/link";
import type { Metadata } from "next";
import { BadgeCheck, BellRing, CalendarDays, Eye, HeartHandshake, ShieldCheck, Target } from "lucide-react";
import { db } from "@/db";
import { jobs, employers, memberships } from "@/db/schema";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { CountUp, Reveal } from "@/components/motion";
import { Badge } from "@/components/ui";
import { demoJobs, demoEmployers } from "@/lib/demo-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "About us",
  description: "KaziLink is Tanzania's verified job platform built on a simple promise: yearly access to verified opportunities.",
};

export default async function AboutPage() {
  const openCond = and(eq(jobs.status, "published"), or(isNull(jobs.deadline), gt(jobs.deadline, new Date())));
  let jobCount: { n: number }[] = [{ n: 0 }];
  let employerCount: { n: number }[] = [{ n: 0 }];
  let memberCount: { n: number }[] = [{ n: 0 }];
  try {
    [jobCount, employerCount, memberCount] = await Promise.all([
      db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(openCond),
      db.select({ n: sql<number>`count(*)::int` }).from(employers).where(eq(employers.status, "approved")),
      db.select({ n: sql<number>`count(*)::int` }).from(memberships).where(eq(memberships.status, "active")),
    ]);
  } catch (err) {
    console.warn("[about] DB unavailable, rendering with demo stats:", (err as Error)?.message ?? err);
    jobCount = [{ n: demoJobs.length }];
    employerCount = [{ n: demoEmployers.length }];
    memberCount = [{ n: 128 }];
  }

  return (
    <div>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="hero-glow pointer-events-none absolute -top-32 right-[-6%] h-[440px] w-[440px] rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 left-[24%] h-[150%] w-[320px] rotate-[18deg]" />
        <div className="pointer-events-none absolute -right-28 top-1/2 h-[360px] w-[360px] -translate-y-1/2 rounded-full border border-white/6" />
        <div className="hero-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-32" />
        <div className="container-x relative grid gap-8 py-12 sm:py-16 lg:grid-cols-[1.3fr_1fr] lg:items-center">
          <div className="rise-in">
            <Badge tone="solid" className="border border-white/20 bg-white/10">
              <ShieldCheck className="h-3.5 w-3.5" /> About KaziLink
            </Badge>
            <h1 className="mt-4 text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl">
              A fairer way to find work in Tanzania
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-white/80 sm:text-base">
              Job seekers deserve two things: opportunities they can trust, and access they can
              afford. KaziLink was built around both. Every employer is verified, every listing is
              reviewed by a human moderator.
            </p>
            <div className="mt-6 grid max-w-md grid-cols-3 divide-x divide-white/10 rounded-2xl border border-white/12 bg-white/5 backdrop-blur">
              {[
                { n: jobCount[0]?.n ?? 0, label: "Open jobs" },
                { n: employerCount[0]?.n ?? 0, label: "Verified employers" },
                { n: memberCount[0]?.n ?? 0, label: "Yearly members" },
              ].map((s) => (
                <div key={s.label} className="px-4 py-3.5">
                  <div className="text-xl font-extrabold sm:text-2xl"><CountUp value={s.n} /></div>
                  <div className="mt-0.5 text-[10px] font-medium text-white/80">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
          <div className="rise-in hidden lg:block" style={{ animationDelay: "120ms" }}>
            <div className="relative rounded-3xl border border-white/15 bg-white/6 p-6 text-center backdrop-blur-md">
              <CalendarDays className="mx-auto h-12 w-12 text-white/50" />
              <h2 className="mt-3 font-display text-2xl font-extrabold text-white/50">Yearly access.</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/85">
                Verified opportunities throughout the year.
              </p>
              <div className="mt-5 flex justify-center gap-2">
                {["Yearly access", "Fresh updates"].map((t) => (
                  <span key={t} className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-bold text-white/90">{t}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container-x grid gap-4 py-12 md:grid-cols-3">
        {[
          { Icon: Target, title: "Our mission", body: "Connect every serious job seeker in Tanzania with verified, current opportunities." },
          { Icon: Eye, title: "Our vision", body: "A transparent labour market where fake vacancies, ghost employers and endless fees simply don't exist." },
          { Icon: HeartHandshake, title: "Our promise", body: <><span className="text-navy/50">Yearly access.</span> If we ever change that promise, our refund policy protects you.</> },
        ].map((v, i) => (
          <Reveal key={v.title} delay={i * 90}>
            <div className="card card-hover h-full p-6">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-white shadow-[0_10px_24px_rgba(20,43,79,.3)]"><v.Icon className="h-5 w-5" /></span>
              <h2 className="mt-3 text-lg font-bold">{v.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-navy/85">{v.body}</p>
            </div>
          </Reveal>
        ))}
      </section>

      <section className="border-y border-navy/10 bg-white py-12">
        <div className="container-x grid gap-8 lg:grid-cols-2">
          <Reveal>
            <p className="section-eyebrow">Why we're different</p>
            <h2 className="section-title">Trust is our product</h2>
            <p className="mt-3 text-sm leading-relaxed text-navy/85">
              Most job boards optimise for volume. We optimise for truth. Employers submit
              registration documents for review before they can post. Moderators approve every
              vacancy before it reaches members. Payments are verified server-side by the payment
              gateway — never by a browser redirect — so your access is safe and verified.
            </p>
            <Link href="/register" className="btn-primary btn-lg mt-5">Create your account</Link>
          </Reveal>
          <ul className="space-y-3">
            {[
              { Icon: ShieldCheck, t: "Verified employers only", d: "Company identity, contacts and industry checked by our admin team." },
              { Icon: BadgeCheck, t: "Moderated listings", d: "Every job passes human review before publication. Fraud is removed and employers suspended." },
              { Icon: CalendarDays, t: "Yearly access", d: "One yearly fee unlocks everything." },
              { Icon: BellRing, t: "Alerts on your terms", d: "Immediate, daily digest or weekly digest — you choose how we notify you." },
            ].map((x, i) => (
              <Reveal key={x.t} delay={i * 70} as="li">
                <div className="card flex gap-3.5 p-4">
                  <x.Icon className="mt-0.5 h-5 w-5 shrink-0 text-navy" />
                  <div>
                    <h3 className={`text-sm font-bold ${x.t === "Yearly access" ? "text-navy/50" : ""}`}>{x.t}</h3>
                    <p className="mt-1 text-sm text-navy/80">{x.d}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ul>
        </div>
      </section>

      <section className="container-x py-12 text-center">
        <Reveal>
          <h2 className="text-2xl font-bold tracking-tight">Built for Tanzania, built to last</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-navy/85">
            Mobile money first: M-Pesa, Airtel Money, Mixx by Yas and HaloPesa. Local support. Local
            employers. Your career, connected.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link href="/jobs" className="btn-primary btn-md">Browse jobs</Link>
            <Link href="/contact" className="btn-outline btn-md">Talk to us</Link>
          </div>
        </Reveal>
      </section>
    </div>
  );
}