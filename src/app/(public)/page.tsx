import Link from "next/link";
import { db } from "@/db";
import { users, jobs, employers, jobCategories, testimonials, faqs, memberships } from "@/db/schema";
import { and, asc, desc, eq, gt, gte, isNull, or, sql } from "drizzle-orm";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Briefcase,
  Building2,
  Calculator,
  CheckCircle2,
  ChefHat,
  Code2,
  Factory,
  FileText,
  GraduationCap,
  Hammer,
  HeartHandshake,
  HeartPulse,
  Megaphone,
  Newspaper,
  Plane,
  Radio,
  Scale,
  ShoppingCart,
  ShieldCheck,
  Sparkles,
  Sprout,
  Truck,
  Users,
  Wallet,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/auth";
import { dashboardPath } from "@/lib/roles";
import { queryPublishedJobs, salaryRange, applicationCountsFor } from "@/lib/jobs";
import { JobCard, CompanyMark } from "@/components/job-card";
import { HeroSearch } from "@/components/hero-search";
import { Badge } from "@/components/ui";
import { Reveal, CountUp, Marquee, SearchShortcut } from "@/components/motion";
import { demoCategories, demoJobs, demoFaqs, demoTestimonials, demoEmployers, demoMemberAvatars } from "@/lib/demo-data";

export const dynamic = "force-dynamic";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  code: Code2,
  health: HeartPulse,
  finance: Calculator,
  education: GraduationCap,
  engineering: Wrench,
  transport: Truck,
  marketing: Megaphone,
  hospitality: ChefHat,
  "supermarket-retail": ShoppingCart,
  legal: Scale,
  "accounting-finance": Calculator,
  "technology-it": Code2,
  "health-medical": HeartPulse,
  "education-training": GraduationCap,
  "transport-logistics": Truck,
  "sales-marketing": Megaphone,
  "customer-service": Users,
  "administration-office": FileText,
  "construction-trades": Hammer,
  "agriculture-farming": Sprout,
  "security-safety": ShieldCheck,
  "cleaning-housekeeping": CheckCircle2,
  "beauty-wellness": Sparkles,
  "manufacturing-production": Factory,
  "media-creative": Newspaper,
  telecommunications: Radio,
  "real-estate-property": Building2,
  "ngo-community": HeartHandshake,
  "mining-energy": Zap,
  "legal-compliance": Scale,
  "banking-microfinance": Banknote,
  "tourism-travel": Plane,
};

export default async function HomePage() {
  const dbTimeout = <T,>(p: Promise<T>, ms = 4000) =>
    Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("db timeout")), ms))]);

  let settings: Record<string, string>;
  try {
    settings = await dbTimeout(getSettings(), 4000);
  } catch {
    const { SETTING_DEFAULTS } = await import("@/lib/settings");
    settings = { ...SETTING_DEFAULTS };
  }
  let session: any = null;
  try { session = await dbTimeout(getSessionUser(), 4000); } catch { session = null; }
  const isMember = !!session && session.role === "seeker" && session.membershipActive;
  const openCond = and(eq(jobs.status, "published"), or(isNull(jobs.deadline), gt(jobs.deadline, new Date())));

  let featured: any[] = [];
  let latest: any = { rows: [], total: 0 };
  let cats: any[] = [];
  let quotes: any[] = [];
  let faqRows: any[] = [];
  let jobCount: any[] = [{ n: 0 }];
  let employerCount: any[] = [{ n: 0 }];
  let memberCount: any[] = [{ n: 0 }];
  let catCounts: any[] = [];
  let newToday: any[] = [{ n: 0 }];
  let trustedEmployers: any[] = [];
  let memberAvatars: any[] = [];
  try {
    [featured, latest, cats, quotes, faqRows, jobCount, employerCount, memberCount, catCounts, newToday, trustedEmployers, memberAvatars] =
      await dbTimeout(Promise.all([
      db
        .select({ j: jobs, companyName: employers.companyName, logoFileId: employers.logoFileId, categoryName: jobCategories.name })
        .from(jobs)
        .innerJoin(employers, eq(jobs.employerId, employers.id))
        .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
        .where(and(openCond, eq(jobs.isFeatured, true)))
        .orderBy(desc(jobs.publishedAt))
        .limit(3),
      queryPublishedJobs({ perPage: 20 }),
      db.select().from(jobCategories).where(eq(jobCategories.isActive, true)).orderBy(asc(jobCategories.sortOrder)).limit(10),
      db.select().from(testimonials).where(eq(testimonials.isActive, true)).orderBy(asc(testimonials.sortOrder)).limit(3),
      db.select().from(faqs).where(eq(faqs.isActive, true)).orderBy(asc(faqs.sortOrder)).limit(5),
      db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(openCond),
      db.select({ n: sql<number>`count(*)::int` }).from(employers).where(eq(employers.status, "approved")),
      db.select({ n: sql<number>`count(*)::int` }).from(memberships).where(eq(memberships.status, "active")),
      db.select({ categoryId: jobs.categoryId, n: sql<number>`count(*)::int` }).from(jobs).where(openCond).groupBy(jobs.categoryId),
      db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(and(openCond, gte(jobs.publishedAt, sql`now() - interval '24 hours'`))),
      db.select({ name: employers.companyName }).from(employers).where(eq(employers.status, "approved")).orderBy(asc(employers.companyName)).limit(8),
      db
        .select({ fullName: users.fullName })
        .from(users)
        .innerJoin(memberships, and(eq(memberships.userId, users.id), eq(memberships.status, "active")))
        .orderBy(asc(users.id))
        .limit(4),
      ]));
  } catch (err) {
    console.warn("[home] DB unavailable, rendering with demo data:", (err as Error)?.message ?? err);
    featured = demoJobs.filter((r) => r.j.isFeatured).slice(0, 3) as any;
    latest = { rows: demoJobs as any, total: demoJobs.length, page: 1, pages: 1 } as any;
    cats = demoCategories as any;
    quotes = demoTestimonials as any;
    faqRows = demoFaqs as any;
    jobCount = [{ n: demoJobs.length }];
    employerCount = [{ n: demoEmployers.length }];
    memberCount = [{ n: 128 }];
    catCounts = demoCategories.map((c) => ({ categoryId: c.id, n: demoJobs.filter((j) => j.j.categoryId === c.id).length }));
    newToday = [{ n: 3 }];
    trustedEmployers = demoEmployers as any;
    memberAvatars = demoMemberAvatars as any;
  }
  const catCountMap = new Map(catCounts.map((c: any) => [c.categoryId, c.n]));
  let featuredCounts = new Map<number, number>();
  try {
    featuredCounts = await dbTimeout(applicationCountsFor(featured.map((r: any) => r.j.id)), 3000);
  } catch {
    // DB unavailable — counts stay empty.
  }
  const featuredRows = featured.length > 0
    ? [
        ...featured.map((r: any) => ({ ...r, applicationCount: featuredCounts.get(r.j.id) ?? 0 })),
        ...(latest.rows ?? [])
          .filter((r: any) => !featured.some((f: any) => f.j.id === r.j.id))
          .slice(0, 30)
          .map((r: any) => ({ j: r.j, companyName: r.companyName, logoFileId: r.logoFileId, categoryName: r.categoryName, applicationCount: r.applicationCount })),
      ]
    : (latest.rows ?? []).slice(0, 30).map((r: any) => ({ j: r.j, companyName: r.companyName, logoFileId: r.logoFileId, categoryName: r.categoryName, applicationCount: r.applicationCount }));
  const marqueeNames = trustedEmployers.map((e) => e.name);
  const members = memberCount[0]?.n ?? 0;

  return (
    <div>
      {/* ------------------------------- Hero ------------------------------- */}
      <section className="relative flex min-h-[calc(100svh-190px)] flex-col justify-center overflow-hidden bg-navy text-white">
        {/* background */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_70%_-10%,rgba(255,255,255,0.16),transparent_60%),radial-gradient(ellipse_50%_50%_at_10%_110%,rgba(255,255,255,0.10),transparent_55%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.07]" style={{backgroundImage:'linear-gradient(rgba(255,255,255,.9) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.9) 1px, transparent 1px)', backgroundSize:'56px 56px'}} />
        <div className="pointer-events-none absolute -top-24 right-[10%] h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent" />
        <SearchShortcut targetId="hero-q" />

        <div className="container-x relative w-full py-8 sm:py-10 lg:py-12">
          <div className="mx-auto max-w-4xl text-center">
            <p className="text-[11px] font-bold uppercase tracking-[0.24em] text-white/90">Tanzania&apos;s verified job platform</p>

            <h1 className="mx-auto mt-4 max-w-4xl text-balance text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[56px]">
              {(() => {
                const t = (settings.hero_title || "").trim();
                const yearly = /\s+Yearly access\.?$/i;
                if (yearly.test(t)) {
                  return (
                    <>
                      <span className="block">{t.replace(yearly, "").trim()}</span>
                      <span className="mt-2 block text-white/50">Yearly access.</span>
                    </>
                  );
                }
                const parts = t.split(/\s+[—–]\s+|\s+-\s+/);
                if (parts.length > 1) {
                  return (
                    <>
                      <span className="block">{parts[0]}</span>
                      <span className="mt-2 block text-white/50">{parts.slice(1).join(" — ")}</span>
                    </>
                  );
                }
                return t;
              })()}
            </h1>

            <p className="mx-auto mt-3 max-w-xl text-base leading-7 text-white/80">
              {settings.hero_subtitle}
            </p>
          </div>

          <div className="mx-auto mt-7 max-w-4xl">
            <HeroSearch categories={cats.map((c: any) => ({ name: c.name, slug: c.slug }))} />

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <Link href="/jobs" className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-bold text-navy shadow-[0_8px_24px_rgba(0,0,0,.18)] transition-transform hover:-translate-y-0.5">
                Browse jobs <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/about" className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white/90 backdrop-blur transition-colors hover:border-white/40 hover:bg-white/[0.08]">
                How it works
              </Link>
            </div>
          </div>

          <div className="mx-auto mt-7 flex max-w-4xl flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-white/10 pt-5 text-sm text-white/80">
            {members > 0 && (
              <div className="flex items-center gap-2.5">
                <div className="flex -space-x-2">
                  {memberAvatars.map((m: any) => (
                    <span key={m.fullName} className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-navy bg-white/15 text-[9px] font-bold text-white">
                      {m.fullName.split(/\s+/).slice(0, 2).map((w: string) => w[0]?.toUpperCase()).join("")}
                    </span>
                  ))}
                </div>
                <span className="text-xs"><span className="font-semibold text-white">{members.toLocaleString()}</span> members</span>
              </div>
            )}
            <span className="hidden h-4 w-px bg-white/10 sm:block" aria-hidden="true" />
            <span className="inline-flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-white/90" />
              <span className="font-semibold text-white"><CountUp value={jobCount[0]?.n ?? 0} /></span>
              <span>open jobs</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-white/90" />
              <span className="font-semibold text-white"><CountUp value={employerCount[0]?.n ?? 0} /></span>
              <span>verified employers</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <BadgeCheck className="h-4 w-4 text-emerald-300/80" />
              <span>Verified listings only</span>
            </span>
          </div>
        </div>
      </section>

      {/* --------------------------- Trust marquee --------------------------- */}
      {marqueeNames.length > 0 && (
        <section className="border-y border-navy/10 bg-white py-3">
          <div className="container-x">
            <p className="mb-2 text-center text-[11px] font-bold uppercase tracking-[0.22em] text-navy/85">Trusted by employers</p>
            <Marquee items={marqueeNames} />
          </div>
        </section>
      )}

      {/* --------------------------- Featured jobs --------------------------- */}
      <section className="container-x py-11 sm:py-14">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-eyebrow">Latest opportunities</p>
              <h2 className="section-title">Latest verified jobs</h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-navy/85">
                Every listing is reviewed before it goes live. Apply with confidence.
              </p>
            </div>
            <Link href="/jobs" className="btn-outline btn-md">
              View all jobs <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </Reveal>
        <div className="mt-6 flex flex-col gap-3">
          {featuredRows.length > 0 ? featuredRows.map((r: any, i: number) => (
            <Reveal key={r.j.id} delay={i * 70}>
              <JobCard
                job={{ ...r.j, companyName: r.companyName, logoFileId: r.logoFileId, categoryName: r.categoryName, applicationCount: r.applicationCount }}
              />
            </Reveal>
          )) : (
            <div className="card p-7 text-center text-sm text-navy/85">
              No jobs to show yet. Check back soon.
            </div>
          )}
        </div>
      </section>

      {/* --------------------------- Categories --------------------------- */}
      <section className="border-y border-navy/10 bg-slate-50/70 py-11 sm:py-14">
        <div className="container-x">
          <Reveal>
            <p className="section-eyebrow">Browse by category</p>
            <h2 className="section-title">Find work in your field</h2>
          </Reveal>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {cats.map((c: any, i: number) => {
              const Icon = CATEGORY_ICONS[c.slug] || CATEGORY_ICONS.briefcase || Briefcase;
              const count = catCountMap.get(c.id) ?? 0;
              return (
                <Reveal key={c.id} delay={i * 35}>
                  <Link href={`/jobs?category=${c.slug}`} className="card card-hover group flex items-center gap-3 p-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-navy/5 text-navy shadow-[inset_0_1px_0_rgba(255,255,255,.8)] transition-all duration-300 group-hover:bg-navy group-hover:text-white group-hover:shadow-[0_8px_18px_rgba(20,43,79,.22)]">
                      <Icon className="h-4.5 w-4.5 transition-transform duration-300 group-hover:scale-110" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-bold text-navy">{c.name}</div>
                      <div className="mt-0.5 text-[11px] font-medium text-navy/85">{count} open job{count === 1 ? "" : "s"}</div>
                    </div>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-navy/25 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-navy/85" />
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* --------------------------- How it works --------------------------- */}
      <section className="container-x py-11 sm:py-14">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="section-eyebrow">How it works</p>
            <h2 className="section-title">Simple. Fair. Built for you.</h2>
            <p className="mt-3 text-sm leading-relaxed text-navy/85">
              Every verified opportunity, all year.
            </p>
          </div>
        </Reveal>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {[
            { step: "01", Icon: Users, title: "Create your free account", body: "Sign up in minutes and tell us what kind of work you're looking for." },
            { step: "02", Icon: Wallet, title: "Yearly access", body: "Access verified jobs with one yearly subscription." },
            { step: "03", Icon: BadgeCheck, title: "Apply to verified jobs", body: "Browse moderated listings, get alerts, and apply directly with confidence." },
          ].map((s, i) => (
            <Reveal key={s.step} delay={i * 90}>
              <div className="card card-hover group h-full p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-navy text-white shadow-[0_10px_24px_rgba(20,43,79,.28)] transition-transform duration-300 group-hover:scale-105">
                    <s.Icon className="h-5 w-5" />
                  </span>
                  <span className="font-display text-3xl font-extrabold text-navy/12">{s.step}</span>
                </div>
                <h3 className={`mt-4 font-display text-lg font-extrabold tracking-tight ${s.title === "Yearly access" ? "text-navy/50" : "text-navy"}`}>{s.title}</h3>
                <p className="mt-2 border-t border-navy/5 pt-2.5 text-sm leading-relaxed text-navy/85">{s.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* --------------------------- Testimonials --------------------------- */}
      {quotes.length > 0 && (
        <section className="border-y border-navy/10 bg-navy py-11 text-white sm:py-14">
          <div className="container-x">
            <Reveal>
              <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/90">Success stories</p>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">Real people. Real results.</h2>
            </Reveal>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {quotes.map((q: any, i: number) => (
                <Reveal key={q.id} delay={i * 80}>
                  <figure className="h-full rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.08] to-white/[0.03] p-5 backdrop-blur transition-all duration-300 hover:-translate-y-1 hover:border-white/20 hover:shadow-[0_18px_40px_-12px_rgba(0,0,0,.35)]">
                    <div className="font-serif text-3xl leading-none text-white/30">“</div>
                    <blockquote className="mt-2 text-sm leading-relaxed text-white/80">{q.quote}</blockquote>
                    <figcaption className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3.5">
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-xs font-bold ring-1 ring-white/10">
                        {q.name.split(/\s+/).slice(0,2).map((w: string) => w[0]).join("")}
                      </span>
                      <div>
                        <div className="text-sm font-semibold">{q.name}</div>
                        <div className="text-[11px] text-white/80">{q.role}</div>
                      </div>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* --------------------------- FAQ --------------------------- */}
      {faqRows.length > 0 && (
        <section className="container-x py-11 sm:py-14">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <p className="section-eyebrow">Questions &amp; answers</p>
              <h2 className="section-title">Everything you need to know</h2>
            </div>
          </Reveal>
          <div className="mx-auto mt-6 max-w-3xl space-y-2.5">
            {faqRows.map((f: any, i: number) => (
              <Reveal key={f.id} delay={i * 50}>
                <details className="card group p-4 open:border-navy/25 open:shadow-[0_12px_32px_-12px_rgba(20,43,79,.16)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-bold text-navy [&::-webkit-details-marker]:hidden">
                    {f.question}
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy/5 text-base font-semibold text-navy/85 transition-all duration-200 group-hover:bg-navy/10 group-hover:text-navy group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-2.5 border-t border-navy/5 pt-2.5 text-sm leading-relaxed text-navy/85">{f.answer}</p>
                </details>
              </Reveal>
            ))}
          </div>
          <div className="mt-4 text-center">
            <Link href="/faq" className="link text-sm font-semibold">See all FAQs <ArrowRight className="ml-1 inline h-3.5 w-3.5" /></Link>
          </div>
        </section>
      )}

      {/* --------------------------- Final CTA --------------------------- */}
      <section className="container-x pb-12 sm:pb-14">
        <div className="hero-grid relative overflow-hidden rounded-3xl bg-navy px-7 py-10 text-white sm:px-10 sm:py-12">
          <div className="hero-glow pointer-events-none absolute -top-20 right-0 h-64 w-64 rounded-full" />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Ready to find your next opportunity?</h2>
              <p className="mt-2 max-w-xl text-sm text-white/80">
                Verified jobs. <span className="text-white/50">Yearly access.</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/register" className="btn-white btn-lg">Create free account <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/jobs" className="btn-md inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10">Browse jobs</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
