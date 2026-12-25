import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import {
  Banknote, Briefcase, CalendarClock, Eye, GraduationCap, Lock, MapPin,
  ShieldCheck, TrendingUp, Building2, Globe,
} from "lucide-react";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import {
  getJobBySlug, excerptOf, salaryRange, labelFor, jobJsonLd, queryPublishedJobs,
  EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, EDUCATION_LEVELS, savedJobIds, appliedJobIds,
} from "@/lib/jobs";
import { getSettings, feeOf } from "@/lib/settings";
import { CompanyMark, JobCard } from "@/components/job-card";
import { ApplyButton, SaveButton, ShareButton } from "@/components/job-actions";
import { Badge } from "@/components/ui";
import { fmtDate, timeAgo } from "@/lib/client";
import { demoJobs } from "@/lib/demo-data";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const row = await getJobBySlug(id);
    // Throw here (before streaming begins) so unknown jobs return a real 404
    // status instead of a soft-404 inside the loading skeleton.
    if (!row || row.j.status !== "published") notFound();
    return {
      title: `${row.j.title} - ${row.e.companyName}`,
      description: excerptOf(row.j.description, 155),
      openGraph: {
        title: `${row.j.title} at ${row.e.companyName}`,
        description: excerptOf(row.j.description, 155),
        type: "article",
      },
    };
  } catch (err) {
    // Re-throw Next.js notFound() sentinel; fall back for DB-unavailable.
    if ((err as any)?.digest === "NEXT_NOT_FOUND") throw err;
    const d = demoJobs.find((r) => r.j.slug === id || String(r.j.id) === id);
    if (d) {
      return {
        title: `${d.j.title} - ${d.companyName}`,
        description: excerptOf(d.j.description, 155),
      };
    }
    return { title: "Job details", description: "Job details are temporarily unavailable." };
  }
}

export default async function JobDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let row: any;
  let demoMode = false;
  try {
    row = await getJobBySlug(id);
  } catch (err) {
    if ((err as any)?.digest === "NEXT_NOT_FOUND") throw err;
    console.warn("[job-detail] DB unavailable, using demo data:", (err as Error)?.message ?? err);
    const d = demoJobs.find((r) => r.j.slug === id || String(r.j.id) === id);
    if (d) {
      demoMode = true;
      row = {
        j: d.j,
        e: { id: 1, userId: 1, companyName: d.companyName, description: "A verified employer on KaziLink.", industry: d.categoryName, location: d.j.location, website: "", logoFileId: null, status: "approved", createdAt: new Date(), updatedAt: new Date() },
        categoryName: d.categoryName,
        categorySlug: d.categorySlug,
      };
    } else {
      row = null;
    }
  }
  if (!row || row.j.status !== "published") {
    if (demoMode) { /* shouldn't happen */ }
    notFound();
  }
  const { j, e } = row;

  const user = await getSessionUser();
  const member = !!user && user.role === "seeker" && user.membershipActive;
  const settings = await getSettings();
  try { await db.update(jobs).set({ views: sql`${jobs.views} + 1` }).where(eq(jobs.id, j.id)); } catch { /* no-op when DB is down */ }
  let saved = new Set<number>();
  let applied = new Set<number>();
  let similarRows: Awaited<ReturnType<typeof queryPublishedJobs>>["rows"] = [];
  try {
    saved = user && member ? await savedJobIds(user.id, [j.id]) : new Set<number>();
    applied = user && member ? await appliedJobIds(user.id, [j.id]) : new Set<number>();
    const similar = await queryPublishedJobs({ category: row.categorySlug, perPage: 4 });
    similarRows = similar.rows.filter((r) => r.j.id !== j.id).slice(0, 3);
  } catch {
    // DB unavailable — render without personalization/similar jobs.
  }
  if (demoMode && similarRows.length === 0) {
    similarRows = (demoJobs.filter((r) => r.categorySlug === row.categorySlug && r.j.id !== j.id).slice(0, 3) as any);
  }
  const salary = salaryRange(j);

  return (
    <div className="container-x py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jobJsonLd(j, e.companyName)) }}
      />
      <nav className="text-xs text-navy/50" aria-label="Breadcrumb">
        <Link href="/jobs" className="hover:underline">Jobs</Link>
        <span className="mx-1.5">/</span>
        <Link href={`/jobs?category=${row.categorySlug}`} className="hover:underline">{row.categoryName}</Link>
        <span className="mx-1.5">/</span>
        <span className="text-navy/80">{j.title}</span>
      </nav>

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* Header */}
          <header className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start gap-4">
              <CompanyMark name={e.companyName} logoFileId={e.logoFileId} size="h-14 w-14 text-lg" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{j.title}</h1>
                  {j.isFeatured && <Badge tone="solid">Featured</Badge>}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-navy/85">
                  <span className="font-semibold text-navy/80">{e.companyName}</span>
                  <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" /> Verified employer</span>
                </p>
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="chip"><MapPin className="h-3 w-3" /> {j.location}</span>
              <span className="chip"><Briefcase className="h-3 w-3" /> {labelFor(EMPLOYMENT_TYPES, j.employmentType)}</span>
              <span className="chip"><TrendingUp className="h-3 w-3" /> {labelFor(EXPERIENCE_LEVELS, j.experienceLevel)}</span>
              <span className="chip"><GraduationCap className="h-3 w-3" /> {labelFor(EDUCATION_LEVELS, j.educationLevel)}</span>
              {salary && <span className="chip"><Banknote className="h-3 w-3" /> {salary} / month</span>}
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-navy/10 pt-5">
              <ApplyButton jobId={j.id} jobTitle={j.title} member={member} applied={applied.has(j.id)} big />
              {member && <SaveButton jobId={j.id} initialSaved={saved.has(j.id)} />}
              <ShareButton title={j.title} slug={j.slug} />
              <span className="ml-auto flex items-center gap-4 text-xs text-navy/50">
                <span className="inline-flex items-center gap-1"><Eye className="h-3.5 w-3.5" /> {j.views + 1} views</span>
                <span suppressHydrationWarning>Posted {timeAgo(j.publishedAt)}</span>
              </span>
            </div>
          </header>

          {/* Description */}
          <section className="card p-5 sm:p-6">
            <h2 className="text-lg font-bold">About this role</h2>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-navy/85">
              {member ? j.description : excerptOf(j.description, 300)}
            </p>

            {!member && (
              <div className="hero-grid mt-5 rounded-2xl bg-navy p-5 text-white sm:p-6">
                <Lock className="h-6 w-6" />
                <h3 className="mt-3 text-lg font-bold">The full listing is for <span className="text-white/50">yearly members</span></h3>
                <p className="mt-2 text-sm text-white/85">
                  Unlock the complete description, responsibilities, required skills and one-click
                  applying with {settings.currency} {feeOf(settings).toLocaleString()} for{" "}
                  <span className="text-white/50">yearly access</span>.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <Link href={user ? "/dashboard?tab=membership" : "/register"} className="btn-white btn-md">
                    Unlock <span className="text-navy/50">yearly access</span>
                  </Link>
                  <Link href="/pricing" className="btn-md btn border border-white/30 text-white hover:bg-white/10">
                    How pricing works
                  </Link>
                </div>
              </div>
            )}

            {member && j.responsibilities && (
              <>
                <h2 className="mt-6 text-lg font-bold">Responsibilities</h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-navy/85">{j.responsibilities}</p>
              </>
            )}
            {member && j.skills && (
              <>
                <h2 className="mt-6 text-lg font-bold">Required skills</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {j.skills.split(",").map((s: string) => s.trim()).filter(Boolean).map((s: string) => (
                    <span key={s} className="chip">{s}</span>
                  ))}
                </div>
              </>
            )}
            {member && j.applicationInstructions && (
              <>
                <h2 className="mt-6 text-lg font-bold">How to apply</h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-navy/85">{j.applicationInstructions}</p>
              </>
            )}
          </section>

          {/* Similar */}
          {similarRows.length > 0 && (
            <section>
              <h2 className="text-lg font-bold">Similar opportunities</h2>
              <div className="mt-4 flex flex-col gap-4">
                {similarRows.map((r) => (
                  <JobCard key={r.j.id} job={{ ...r.j, companyName: r.companyName, logoFileId: r.logoFileId, categoryName: r.categoryName, applicationCount: r.applicationCount }} />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-5 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <h3 className="text-sm font-bold uppercase tracking-wider text-navy/85">Job overview</h3>
            <dl className="mt-4 space-y-3 text-sm">
              {[
                ["Category", row.categoryName],
                ["Employment type", labelFor(EMPLOYMENT_TYPES, j.employmentType)],
                ["Experience", labelFor(EXPERIENCE_LEVELS, j.experienceLevel)],
                ["Education", labelFor(EDUCATION_LEVELS, j.educationLevel)],
                ["Location", j.location],
                ["Salary", salary ?? "Negotiable"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-navy/85">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4 border-t border-navy/10 pt-3">
                <dt className="flex items-center gap-1.5 text-navy/85"><CalendarClock className="h-4 w-4" /> Deadline</dt>
                <dd className="font-semibold">{j.deadline ? fmtDate(j.deadline) : "Open until filled"}</dd>
              </div>
            </dl>
          </div>
          <div className="card p-6">
            <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-navy/85">
              <Building2 className="h-4 w-4" /> About {e.companyName}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-navy/85">
              {member ? e.description : excerptOf(e.description, 140)}
            </p>
            <div className="mt-4 space-y-2 text-xs text-navy/85">
              <p className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> {e.location}</p>
              {e.industry && <p className="flex items-center gap-2"><Briefcase className="h-3.5 w-3.5" /> {e.industry}</p>}
              {member && e.website && (
                <p className="flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5" />
                  <a href={e.website} target="_blank" rel="noopener noreferrer" className="link">{e.website.replace(/^https?:\/\//, "")}</a>
                </p>
              )}
            </div>
            <p className="mt-4 flex items-center gap-2 rounded-xl bg-navy/5 px-3 py-2 text-xs font-semibold text-navy">
              <ShieldCheck className="h-4 w-4" /> Identity & registration verified by KaziLink
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}