import { db } from "@/db";
import { employers, jobs, jobApplications, jobCategories, users } from "@/db/schema";
import { and, desc, eq, sql, inArray } from "drizzle-orm";
import { ApiError, guard, randomToken, withErrors } from "@/lib/auth";
import { body, need, slugify } from "@/lib/validate";
import { parseJobInput } from "@/lib/job-fields";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

async function requireApprovedEmployer(userId: number) {
  const rows = await db.select().from(employers).where(eq(employers.userId, userId)).limit(1);
  const e = rows[0];
  if (!e) throw new ApiError(404, "Employer profile not found.");
  if (e.status !== "approved") {
    throw new ApiError(403, "Your company must be approved by our team before you can manage job postings.");
  }
  return e;
}

async function notifyAdminsOfReview(jobId: number, title: string, company: string) {
  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin"));
  for (const a of admins) {
    await notify(a.id, {
      type: "system",
      title: `Job awaiting approval: ${title}`,
      body: `${company} submitted a vacancy for review.`,
      link: "/admin?tab=jobs",
      dedupeKey: `job-review-${jobId}`,
    });
  }
}

export const GET = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const rows = await db.select().from(employers).where(eq(employers.userId, user.id)).limit(1);
  const employer = rows[0];
  if (!employer) throw new ApiError(404, "Employer profile not found.");
  const list = await db
    .select({ j: jobs, categoryName: jobCategories.name })
    .from(jobs)
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(eq(jobs.employerId, employer.id))
    .orderBy(desc(jobs.createdAt))
    .limit(100);
  const ids = list.map((r) => r.j.id);
  const counts = ids.length
    ? await db
        .select({ jobId: jobApplications.jobId, n: sql<number>`count(*)::int` })
        .from(jobApplications)
        .where(inArray(jobApplications.jobId, ids))
        .groupBy(jobApplications.jobId)
    : [];
  const countMap = new Map(counts.map((c) => [c.jobId, c.n]));
  const categories = await db.select().from(jobCategories).where(eq(jobCategories.isActive, true));
  return Response.json({
    employerStatus: employer.status,
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
    jobs: list.map((r) => ({
      ...r.j,
      categoryName: r.categoryName,
      applicationCount: countMap.get(r.j.id) ?? 0,
    })),
  });
});

export const POST = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const employer = await requireApprovedEmployer(user.id);
  const b = await body(req);
  const fields = await parseJobInput(b);
  const asDraft = b.draft === true;
  const slug = `${slugify(fields.title)}-${randomToken(3)}`;
  const rows = await db
    .insert(jobs)
    .values({
      ...fields,
      employerId: employer.id,
      slug,
      status: asDraft ? "draft" : "pending",
    })
    .returning();
  if (!asDraft) await notifyAdminsOfReview(rows[0].id, fields.title, employer.companyName);
  await audit(user.id, asDraft ? "job.draft_saved" : "job.submitted", "job", rows[0].id);
  return Response.json({ ok: true, job: rows[0] });
});

export const PATCH = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const employer = await requireApprovedEmployer(user.id);
  const b = await body(req);
  need(typeof b.id === "number", "Invalid job id.");
  const rows = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, b.id as number), eq(jobs.employerId, employer.id)))
    .limit(1);
  const job = rows[0];
  if (!job) throw new ApiError(404, "Job not found in your account.");

  if (b.action === "close") {
    await db.update(jobs).set({ status: "closed", updatedAt: new Date() }).where(eq(jobs.id, job.id));
    await audit(user.id, "job.closed", "job", job.id);
    return Response.json({ ok: true, status: "closed" });
  }
  if (b.action === "submit_draft") {
    if (job.status !== "draft" && job.status !== "rejected") {
      throw new ApiError(400, "Only drafts or rejected jobs can be submitted for review.");
    }
    await db.update(jobs).set({ status: "pending", reviewNote: "", updatedAt: new Date() }).where(eq(jobs.id, job.id));
    await notifyAdminsOfReview(job.id, job.title, employer.companyName);
    await audit(user.id, "job.submitted", "job", job.id);
    return Response.json({ ok: true, status: "pending" });
  }

  const fields = await parseJobInput(b);
  const needsReReview = job.status === "published" || job.status === "rejected" || job.status === "closed";
  await db
    .update(jobs)
    .set({
      ...fields,
      updatedAt: new Date(),
      ...(needsReReview ? { status: "pending" as const, reviewNote: "" } : {}),
    })
    .where(eq(jobs.id, job.id));
  if (needsReReview) await notifyAdminsOfReview(job.id, fields.title, employer.companyName);
  await audit(user.id, "job.updated", "job", job.id, { reReview: needsReReview });
  return Response.json({ ok: true, status: needsReReview ? "pending" : job.status });
});

export const DELETE = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const rows = await db.select().from(employers).where(eq(employers.userId, user.id)).limit(1);
  const employer = rows[0];
  if (!employer) throw new ApiError(404, "Employer profile not found.");
  const id = parseInt(req.nextUrl.searchParams.get("id") ?? "", 10);
  need(Number.isInteger(id), "Invalid job id.");
  const jobRows = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, id), eq(jobs.employerId, employer.id)))
    .limit(1);
  if (!jobRows[0]) throw new ApiError(404, "Job not found in your account.");
  const apps = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(jobApplications)
    .where(eq(jobApplications.jobId, id));
  if ((apps[0]?.n ?? 0) > 0) {
    throw new ApiError(400, "This job has applications and cannot be deleted. Close it instead to stop new applications.");
  }
  await db.delete(jobs).where(eq(jobs.id, id));
  await audit(user.id, "job.deleted", "job", id);
  return Response.json({ ok: true });
});