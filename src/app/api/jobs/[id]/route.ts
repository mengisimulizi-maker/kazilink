import { db } from "@/db";
import { jobs } from "@/db/schema";
import { eq, sql } from "drizzle-orm";
import { ApiError, getSessionUser, withErrors } from "@/lib/auth";
import { getJobBySlug, excerptOf, savedJobIds, appliedJobIds } from "@/lib/jobs";

export const GET = withErrors(async (req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const row = await getJobBySlug(id);
  if (!row || row.j.status !== "published") {
    throw new ApiError(404, "This job is no longer available.");
  }
  const user = await getSessionUser();
  const member = !!user && user.role === "seeker" && user.membershipActive && user.isActive;
  await db.update(jobs).set({ views: sql`${jobs.views} + 1` }).where(eq(jobs.id, row.j.id));
  const saved = user && member ? await savedJobIds(user.id, [row.j.id]) : new Set<number>();
  const applied = user && member ? await appliedJobIds(user.id, [row.j.id]) : new Set<number>();
  return Response.json({
    member,
    job: {
      ...row.j,
      description: member ? row.j.description : excerptOf(row.j.description, 300),
      responsibilities: member ? row.j.responsibilities : "",
      applicationInstructions: member ? row.j.applicationInstructions : "",
      companyName: row.e.companyName,
      companyDescription: member ? row.e.description : excerptOf(row.e.description, 140),
      companyWebsite: member ? row.e.website : "",
      companyLocation: row.e.location,
      logoFileId: row.e.logoFileId,
      categoryName: row.categoryName,
      categorySlug: row.categorySlug,
      saved: saved.has(row.j.id),
      applied: applied.has(row.j.id),
      gated: !member,
    },
  });
});