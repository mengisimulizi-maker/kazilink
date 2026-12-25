import Link from "next/link";
import type { Metadata } from "next";
import { Filter, Lock, SearchX } from "lucide-react";
import { db } from "@/db";
import { jobCategories } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth";
import { queryPublishedJobs, EMPLOYMENT_TYPES, EXPERIENCE_LEVELS, EDUCATION_LEVELS } from "@/lib/jobs";
import { getSettings, feeOf } from "@/lib/settings";
import { JobCard } from "@/components/job-card";
import { SaveButton, ShareButton } from "@/components/job-actions";
import { Alert, EmptyState } from "@/components/ui";
import { Reveal } from "@/components/motion";
import { demoJobs, demoCategories } from "@/lib/demo-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Browse verified jobs",
  description: "Search and filter employer-verified job opportunities.",
};

type SP = Record<string, string | string[] | undefined>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default async function JobsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = str(sp.q);
  const location = str(sp.location);
  const category = str(sp.category);
  const type = str(sp.type);
  const experience = str(sp.experience);
  const education = str(sp.education);
  const sort = str(sp.sort);
  const page = Math.max(1, parseInt(str(sp.page) || "1", 10) || 1);

  const user = await getSessionUser();
  const member = !!user && user.role === "seeker" && user.membershipActive;
  let result: Awaited<ReturnType<typeof queryPublishedJobs>> = { rows: [], total: 0, page: 1, pages: 1 };
  let cats: { id: number; name: string; slug: string }[] = [];
  let settings: Record<string, string> = {};
  try {
    [result, cats, settings] = await Promise.all([
      queryPublishedJobs({ q, location, category, type, experience, education, sort, page, perPage: 20 }),
      db.select().from(jobCategories).where(eq(jobCategories.isActive, true)).orderBy(asc(jobCategories.sortOrder)),
      getSettings(),
    ]);
  } catch (err) {
    console.warn("[jobs] DB unavailable, rendering demo jobs list:", (err as Error)?.message ?? err);
    try { settings = await getSettings(); } catch { settings = {}; }
    cats = demoCategories as any;
    const ql = q.toLowerCase();
    const filtered = demoJobs.filter((r) => {
      if (ql && !`${r.j.title} ${r.companyName} ${r.j.skills} ${r.j.description}`.toLowerCase().includes(ql)) return false;
      if (location && !r.j.location.toLowerCase().includes(location.toLowerCase())) return false;
      if (category && r.categorySlug !== category) return false;
      if (type && r.j.employmentType !== type) return false;
      if (experience && r.j.experienceLevel !== experience) return false;
      if (education && r.j.educationLevel !== education) return false;
      return true;
    });
    result = { rows: filtered as any, total: filtered.length, page: 1, pages: 1 } as any;
  }

  const buildUrl = (p: number) => {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, location, category, type, experience, education, sort })) {
      if (v) params.set(k, v);
    }
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return `/jobs${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <section className="hero-grid relative overflow-hidden bg-navy text-white">
        <div className="hero-glow pointer-events-none absolute -top-24 right-[8%] h-72 w-72 rounded-full" />
        <div className="hero-beam pointer-events-none absolute -top-1/4 left-[20%] h-[150%] w-[260px] rotate-[18deg]" />
        <div className="hero-fade-b pointer-events-none absolute inset-x-0 bottom-0 h-20" />
        <div className="container-x relative py-8 sm:py-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-white/80">Verified & moderated</p>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h1 className="font-display text-3xl font-extrabold tracking-tight sm:text-4xl">Browse jobs</h1>
            <p className="text-sm text-white/80">
              <span className="font-display text-lg font-extrabold text-white">{result.total.toLocaleString()}</span>{" "}
              open opportunit{result.total === 1 ? "y" : "ies"}
              {q && <> for “<strong className="text-white">{q}</strong>”</>}
              {location && <> in <strong className="text-white">{location}</strong></>}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {cats.slice(0, 6).map((c) => (
              <Link
                key={c.id}
                href={`/jobs?category=${c.slug}`}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  category === c.slug
                    ? "border-white bg-white text-navy"
                    : "border-white/20 text-white/85 hover:border-white/50 hover:text-white"
                }`}
              >
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      </section>
      <div className="container-x py-10">

      {!member && (
        <div className="mt-6">
          <Alert tone="info">
            <Lock className="mr-1 inline h-3.5 w-3.5" />
            You're seeing job previews.{" "}
            <Link href={user ? "/dashboard?tab=membership" : "/register"} className="link">
              Unlock <span className="text-navy/50">yearly access</span> for {settings.currency} {feeOf(settings).toLocaleString()}
            </Link>{" "}
            to view full descriptions, save jobs and apply.
          </Alert>
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Filters */}
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <details open className="card p-5 lg:open:block" >
            <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-bold lg:pointer-events-none [&::-webkit-details-marker]:hidden">
              <Filter className="h-4 w-4" /> Filters
            </summary>
            <form action="/jobs" method="GET" className="mt-4 space-y-4">
              <div>
                <label className="label" htmlFor="f-q">Keyword</label>
                <input id="f-q" name="q" defaultValue={q} placeholder="Title, skill, company" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="f-loc">Location</label>
                <input id="f-loc" name="location" defaultValue={location} placeholder="City or region" className="input" />
              </div>
              <div>
                <label className="label" htmlFor="f-cat">Category</label>
                <select id="f-cat" name="category" defaultValue={category} className="input">
                  <option value="">All categories</option>
                  {cats.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-type">Job type</label>
                <select id="f-type" name="type" defaultValue={type} className="input">
                  <option value="">Any type</option>
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-exp">Experience</label>
                <select id="f-exp" name="experience" defaultValue={experience} className="input">
                  <option value="">Any level</option>
                  {EXPERIENCE_LEVELS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-edu">Education</label>
                <select id="f-edu" name="education" defaultValue={education} className="input">
                  <option value="">Any education</option>
                  {EDUCATION_LEVELS.map((t) => (
                    <option key={t.id} value={t.id}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label" htmlFor="f-sort">Sort by</label>
                <select id="f-sort" name="sort" defaultValue={sort || "newest"} className="input">
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="salary_desc">Salary: high to low</option>
                  <option value="salary_asc">Salary: low to high</option>
                </select>
              </div>
              <button type="submit" className="btn-primary btn-md w-full">Apply filters</button>
              <Link href="/jobs" className="btn-ghost btn-sm w-full">Reset all</Link>
            </form>
          </details>
        </aside>

        {/* Results */}
        <div>
          {result.rows.length === 0 ? (
            <EmptyState
              icon={<SearchX className="h-6 w-6 text-navy/50" />}
              title="No jobs match your filters"
              body="Try a broader keyword, another location, or clear the filters."
              action={<Link href="/jobs" className="btn-outline btn-md">Clear filters</Link>}
            />
          ) : (
            <>
              <div className="flex flex-col gap-3">
                {result.rows.map((r, i) => (
                  <Reveal key={r.j.id} delay={(i % 10) * 35}>
                    <JobCard
                      job={{ ...r.j, companyName: r.companyName, logoFileId: r.logoFileId, categoryName: r.categoryName, applicationCount: r.applicationCount }}
                      actions={
                        <>
                          {member && user && <SaveButton jobId={r.j.id} initialSaved={false} />}
                          <ShareButton title={r.j.title} slug={r.j.slug} />
                        </>
                      }
                    />
                  </Reveal>
                ))}
              </div>
              {result.pages > 1 && (
                <nav className="mt-7 flex items-center justify-center gap-2" aria-label="Pagination">
                  {result.page > 1 && (
                    <Link href={buildUrl(result.page - 1)} className="btn-outline btn-sm">← Previous</Link>
                  )}
                  <span className="px-3 text-sm font-medium text-navy/85">
                    Page {result.page} of {result.pages}
                  </span>
                  {result.page < result.pages && (
                    <Link href={buildUrl(result.page + 1)} className="btn-outline btn-sm">Next →</Link>
                  )}
                </nav>
              )}
            </>
          )}
        </div>
      </div>
      </div>
    </>
  );
}