import { db } from "@/db";
import { jobs, employers, jobCategories } from "@/db/schema";
import { desc, eq } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, need, oneOf, optS, boolV } from "@/lib/validate";
import { parseJobInput } from "@/lib/job-fields";
import { fanOutJobPublished } from "@/lib/notifications";
import { notify } from "@/lib/notifications";
import { audit } from "@/lib/audit";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const status = req.nextUrl.searchParams.get("status") ?? "";
  const where = ["draft", "pending", "published", "rejected", "closed"].includes(status)
    ? eq(jobs.status, status as "pending")
    : undefined;
  const rows = await db
    .select({ j: jobs, e: employers, categoryName: jobCategories.name })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .innerJoin(jobCategories, eq(jobs.categoryId, jobCategories.id))
    .where(where)
    .orderBy(desc(jobs.createdAt))
    .limit(150);
  const categories = await db.select().from(jobCategories).where(eq(jobCategories.isActive, true));
  return Response.json({
    categories: categories.map((c) => ({ id: c.id, name: c.name })),
    jobs: rows.map((r) => ({
      ...r.j,
      companyName: r.e.companyName,
      employerUserId: r.e.userId,
      categoryName: r.categoryName,
    })),
  });
});

export const POST = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  need(typeof b.id === "number", "Invalid job id.");
  const action = oneOf(b.action, ["approve", "reject", "feature", "close", "edit"] as const, "Action");
  const rows = await db
    .select({ j: jobs, e: employers })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .where(eq(jobs.id, b.id as number))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError(404, "Job not found.");

  if (action === "approve") {
    if (row.e.status !== "approved") {
      throw new ApiError(400, "The employer must be approved before their jobs can be published.");
    }
    await db
      .update(jobs)
      .set({
        status: "published",
        publishedAt: row.j.publishedAt ?? new Date(),
        reviewNote: "",
        updatedAt: new Date(),
      })
      .where(eq(jobs.id, row.j.id));
    const alerted = await fanOutJobPublished(row.j.id);
    await notify(row.e.userId, {
      type: "system",
      title: `Job published: ${row.j.title}`,
      body: "Your vacancy passed review and is now live. Paid members have been alerted.",
      link: "/employer?tab=jobs",
      dedupeKey: `job-approved-${row.j.id}`,
    });
    await audit(admin.id, "job.approved", "job", row.j.id, { alerted });
    return Response.json({ ok: true, alerted });
  }

  if (action === "reject") {
    const note = optS(b.note, "Rejection note", 1000);
    if (!note) throw new ApiError(400, "Provide a note so the employer can fix the listing.");
    await db.update(jobs).set({ status: "rejected", reviewNote: note, updatedAt: new Date() }).where(eq(jobs.id, row.j.id));
    await notify(row.e.userId, {
      type: "system",
      title: `Job needs changes: ${row.j.title}`,
      body: note,
      link: "/employer?tab=jobs",
      dedupeKey: `job-rejected-${row.j.id}-${Date.now()}`,
    });
    await audit(admin.id, "job.rejected", "job", row.j.id, { note });
    return Response.json({ ok: true });
  }

  if (action === "feature") {
    const featured = boolV(b.featured);
    await db.update(jobs).set({ isFeatured: featured, updatedAt: new Date() }).where(eq(jobs.id, row.j.id));
    await audit(admin.id, featured ? "job.featured" : "job.unfeatured", "job", row.j.id);
    return Response.json({ ok: true, isFeatured: featured });
  }

  if (action === "close") {
    await db.update(jobs).set({ status: "closed", updatedAt: new Date() }).where(eq(jobs.id, row.j.id));
    await audit(admin.id, "job.closed", "job", row.j.id);
    return Response.json({ ok: true });
  }

  // edit
  const fields = await parseJobInput((b.fields ?? {}) as Record<string, unknown>);
  await db.update(jobs).set({ ...fields, updatedAt: new Date() }).where(eq(jobs.id, row.j.id));
  await audit(admin.id, "job.edited", "job", row.j.id);
  return Response.json({ ok: true });
});