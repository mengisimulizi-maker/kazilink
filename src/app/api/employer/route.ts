import { db } from "@/db";
import { employers, jobs, jobApplications, users, files } from "@/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";
import { ApiError, guard, withErrors, type SessionUser } from "@/lib/auth";
import { body, s, optS, phoneV, need } from "@/lib/validate";
import { audit } from "@/lib/audit";

async function myEmployer(user: SessionUser) {
  const rows = await db.select().from(employers).where(eq(employers.userId, user.id)).limit(1);
  if (!rows[0]) throw new ApiError(404, "Employer profile not found.");
  return rows[0];
}

export const GET = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const employer = await myEmployer(user);
  const view = req.nextUrl.searchParams.get("view") ?? "overview";

  if (view === "profile") {
    const logo = employer.logoFileId
      ? (await db.select({ id: files.id, originalName: files.originalName }).from(files).where(eq(files.id, employer.logoFileId)).limit(1))[0] ?? null
      : null;
    return Response.json({ employer: { ...employer, logo } });
  }

  const jobStats = await db
    .select({ status: jobs.status, n: sql<number>`count(*)::int` })
    .from(jobs)
    .where(eq(jobs.employerId, employer.id))
    .groupBy(jobs.status);
  const appStats = await db
    .select({ status: jobApplications.status, n: sql<number>`count(*)::int` })
    .from(jobApplications)
    .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
    .where(eq(jobs.employerId, employer.id))
    .groupBy(jobApplications.status);
  const recent = await db
    .select({
      a: jobApplications,
      jobTitle: jobs.title,
      seekerName: users.fullName,
      seekerEmail: users.email,
    })
    .from(jobApplications)
    .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
    .innerJoin(users, eq(jobApplications.seekerId, users.id))
    .where(eq(jobs.employerId, employer.id))
    .orderBy(desc(jobApplications.createdAt))
    .limit(8);
  const totalViews = await db
    .select({ n: sql<number>`coalesce(sum(${jobs.views}),0)::int` })
    .from(jobs)
    .where(eq(jobs.employerId, employer.id));
  return Response.json({
    employer,
    stats: {
      jobsByStatus: Object.fromEntries(jobStats.map((s) => [s.status, s.n])),
      applicationsByStatus: Object.fromEntries(appStats.map((s) => [s.status, s.n])),
      totalApplications: appStats.reduce((a, b) => a + b.n, 0),
      totalViews: totalViews[0]?.n ?? 0,
    },
    recentApplications: recent.map((r) => ({
      id: r.a.id,
      jobTitle: r.jobTitle,
      seekerName: r.seekerName,
      status: r.a.status,
      createdAt: r.a.createdAt,
    })),
  });
});

export const PUT = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const employer = await myEmployer(user);
  const b = await body(req);
  const companyName = s(b.companyName, "Company name", 2, 160);
  const industry = s(b.industry, "Industry", 2, 120);
  const description = s(b.description, "Company description", 20, 4000);
  const website = optS(b.website, "Website", 200);
  const location = s(b.location, "Location", 2, 120);
  const phone = phoneV(b.phone);
  let logoFileId: number | null = null;
  if (b.logoFileId !== undefined && b.logoFileId !== null && b.logoFileId !== "") {
    need(typeof b.logoFileId === "number", "Invalid logo.");
    const rows = await db
      .select({ id: files.id })
      .from(files)
      .where(and(eq(files.id, b.logoFileId as number), eq(files.ownerId, user.id), eq(files.kind, "logo")))
      .limit(1);
    if (!rows[0]) throw new ApiError(400, "Logo not found in your uploads.");
    logoFileId = rows[0].id;
  }
  const resetToPending = employer.status === "rejected";
  await db
    .update(employers)
    .set({
      companyName, industry, description, website, location, phone, logoFileId,
      updatedAt: new Date(),
      ...(resetToPending ? { status: "pending" as const, reviewNote: "" } : {}),
    })
    .where(eq(employers.id, employer.id));
  await audit(user.id, "employer.profile_updated", "employer", employer.id, { resetToPending });
  return Response.json({ ok: true, resubmitted: resetToPending });
});