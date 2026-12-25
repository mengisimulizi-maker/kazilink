// SERVER-ONLY job queries. Pure constants live in ./job-constants (re-exported
// here for server convenience — client components must import job-constants).
import { db } from "@/db";
import { jobs, employers, jobCategories, savedJobs, jobApplications } from "@/db/schema";
import { and, eq, ilike, or, sql, desc, gt, isNull, inArray } from "drizzle-orm";
import {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  EDUCATION_LEVELS,
  excerptOf,
  type EmploymentTypeId,
  type ExperienceLevelId,
  type EducationLevelId,
} from "./job-constants";

export {
  EMPLOYMENT_TYPES,
  EXPERIENCE_LEVELS,
  EDUCATION_LEVELS,
  labelFor,
  salaryRange,
  excerptOf,
} from "./job-constants";

export type JobListOptions = {
  q?: string;
  location?: string;
  category?: string;
  type?: string;
  experience?: string;
  education?: string;
  sort?: string;
  page?: number;
  perPage?: number;
};

export const JOB_SORTS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "salary_desc", label: "Salary: high to low" },
  { id: "salary_asc", label: "Salary: low to high" },
] as const;

export async function queryPublishedJobs(opts: JobListOptions) {
  const page = Math.max(1, opts.page ?? 1);
  const perPage = Math.min(24, Math.max(3, opts.perPage ?? 20));
  const conds = [
    eq(jobs.status, "published"),
    or(isNull(jobs.deadline), gt(jobs.deadline, new Date())),
  ];
  if (opts.q) {
    const p = `%${opts.q}%`;
    conds.push(
      or(ilike(jobs.title, p), ilike(jobs.skills, p), ilike(employers.companyName, p), ilike(jobs.location, p))!
    );
  }
  if (opts.location) conds.push(ilike(jobs.location, `%${opts.location}%`));
  if (opts.category) conds.push(eq(jobCategories.slug, opts.category));
  if (opts.type && EMPLOYMENT_TYPES.some((t) => t.id === opts.type)) {
    conds.push(eq(jobs.employmentType, opts.type as EmploymentTypeId));
  }
  if (opts.experience && EXPERIENCE_LEVELS.some((t) => t.id === opts.experience)) {
    conds.push(eq(jobs.experienceLevel, opts.experience as ExperienceLevelId));
  }
  if (opts.education && EDUCATION_LEVELS.some((t) => t.id === opts.education)) {
    conds.push(eq(jobs.educationLevel, opts.education as EducationLevelId));
  }
  const where = and(...conds);
  const order =
    opts.sort === "oldest"
      ? [sql`${jobs.publishedAt} asc nulls last`]
      : opts.sort === "salary_desc"
        ? [sql`${jobs.salaryMax} desc nulls last`, desc(jobs.publishedAt)]
        : opts.sort === "salary_asc"
          ? [sql`${jobs.salaryMin} asc nulls last`, desc(jobs.publishedAt)]
          : [desc(jobs.isFeatured), desc(jobs.publishedAt)];
  const rows = await db
    .select({
      j: jobs,
      companyName: employers.companyName,
      logoFileId: employers.logoFileId,
      categoryName: jobCategories.name,
      categorySlug: jobCategories.slug,
    })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(where)
    .orderBy(...order)
    .limit(perPage)
    .offset((page - 1) * perPage);
  const counts = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(where);
  const total = counts[0]?.n ?? 0;
  const appCounts = await applicationCountsFor(rows.map((r) => r.j.id));
  return {
    rows: rows.map((r) => ({ ...r, applicationCount: appCounts.get(r.j.id) ?? 0 })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
  };
}

/** Live applicant counts for a set of jobs (one grouped query). */
export async function applicationCountsFor(jobIds: number[]): Promise<Map<number, number>> {
  if (jobIds.length === 0) return new Map();
  const rows = await db
    .select({ jobId: jobApplications.jobId, n: sql<number>`count(*)::int` })
    .from(jobApplications)
    .where(inArray(jobApplications.jobId, jobIds))
    .groupBy(jobApplications.jobId);
  return new Map(rows.map((r) => [r.jobId, r.n]));
}

export async function getJobBySlug(slug: string) {
  const numeric = /^\d+$/.test(slug) ? parseInt(slug, 10) : -1;
  const rows = await db
    .select({
      j: jobs,
      e: employers,
      categoryName: jobCategories.name,
      categorySlug: jobCategories.slug,
    })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(or(eq(jobs.slug, slug), eq(jobs.id, numeric)))
    .limit(1);
  return rows[0] ?? null;
}

export async function savedJobIds(userId: number, jobIds: number[]): Promise<Set<number>> {
  if (jobIds.length === 0) return new Set();
  const rows = await db
    .select({ jobId: savedJobs.jobId })
    .from(savedJobs)
    .where(and(eq(savedJobs.userId, userId), inArray(savedJobs.jobId, jobIds)));
  return new Set(rows.map((r) => r.jobId));
}

export async function appliedJobIds(userId: number, jobIds: number[]): Promise<Set<number>> {
  if (jobIds.length === 0) return new Set();
  const rows = await db
    .select({ jobId: jobApplications.jobId })
    .from(jobApplications)
    .where(and(eq(jobApplications.seekerId, userId), inArray(jobApplications.jobId, jobIds)));
  return new Set(rows.map((r) => r.jobId));
}

export function jobJsonLd(j: typeof jobs.$inferSelect, companyName: string) {
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: j.title,
    description: excerptOf(j.description, 500),
    datePosted: (j.publishedAt ?? j.createdAt).toISOString(),
    validThrough: j.deadline ? j.deadline.toISOString() : undefined,
    employmentType: j.employmentType.toUpperCase(),
    hiringOrganization: { "@type": "Organization", name: companyName },
    jobLocation: {
      "@type": "Place",
      address: { "@type": "PostalAddress", addressLocality: j.location, addressCountry: "TZ" },
    },
    ...(j.salaryMin || j.salaryMax
      ? {
          baseSalary: {
            "@type": "MonetaryAmount",
            currency: j.currency,
            value: {
              "@type": "QuantitativeValue",
              minValue: j.salaryMin ?? undefined,
              maxValue: j.salaryMax ?? undefined,
              unitText: "MONTH",
            },
          },
        }
      : {}),
  };
}