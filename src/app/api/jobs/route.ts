import { getSessionUser, withErrors } from "@/lib/auth";
import { queryPublishedJobs, excerptOf, savedJobIds, appliedJobIds } from "@/lib/jobs";
import { db } from "@/db";
import { jobCategories } from "@/db/schema";
import { asc, eq } from "drizzle-orm";

export const GET = withErrors(async (req) => {
  const sp = req.nextUrl.searchParams;
  const user = await getSessionUser();
  const member = !!user && user.role === "seeker" && user.membershipActive && user.isActive;
  const result = await queryPublishedJobs({
    q: sp.get("q") ?? undefined,
    location: sp.get("location") ?? undefined,
    category: sp.get("category") ?? undefined,
    type: sp.get("type") ?? undefined,
    experience: sp.get("experience") ?? undefined,
    education: sp.get("education") ?? undefined,
    sort: sp.get("sort") ?? undefined,
    page: parseInt(sp.get("page") ?? "1", 10) || 1,
    perPage: parseInt(sp.get("perPage") ?? "20", 10) || 20,
  });
  const ids = result.rows.map((r) => r.j.id);
  const saved = user && member ? await savedJobIds(user.id, ids) : new Set<number>();
  const applied = user && member ? await appliedJobIds(user.id, ids) : new Set<number>();
  const categories = await db
    .select()
    .from(jobCategories)
    .where(eq(jobCategories.isActive, true))
    .orderBy(asc(jobCategories.sortOrder));
  return Response.json({
    member,
    total: result.total,
    page: result.page,
    pages: result.pages,
    categories: categories.map((c) => ({ name: c.name, slug: c.slug, icon: c.icon })),
    jobs: result.rows.map((r) => ({
      id: r.j.id,
      slug: r.j.slug,
      title: r.j.title,
      location: r.j.location,
      employmentType: r.j.employmentType,
      experienceLevel: r.j.experienceLevel,
      educationLevel: r.j.educationLevel,
      salaryMin: r.j.salaryMin,
      salaryMax: r.j.salaryMax,
      currency: r.j.currency,
      skills: r.j.skills,
      description: member ? r.j.description : excerptOf(r.j.description),
      publishedAt: r.j.publishedAt,
      deadline: r.j.deadline,
      isFeatured: r.j.isFeatured,
      companyName: r.companyName,
      logoFileId: r.logoFileId,
      categoryName: r.categoryName,
      categorySlug: r.categorySlug,
      applicationCount: r.applicationCount,
      saved: saved.has(r.j.id),
      applied: applied.has(r.j.id),
      gated: !member,
    })),
  });
});