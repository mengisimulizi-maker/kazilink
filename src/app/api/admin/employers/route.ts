import { db } from "@/db";
import { employers, users, jobs } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, need, oneOf, optS } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const status = req.nextUrl.searchParams.get("status") ?? "";
  const where = ["pending", "approved", "rejected", "suspended"].includes(status)
    ? eq(employers.status, status as "pending")
    : undefined;
  const rows = await db
    .select({ e: employers, u: users })
    .from(employers)
    .innerJoin(users, eq(employers.userId, users.id))
    .where(where)
    .orderBy(desc(employers.createdAt))
    .limit(100);
  const jobCounts = await db
    .select({ employerId: jobs.employerId, n: sql<number>`count(*)::int` })
    .from(jobs)
    .groupBy(jobs.employerId);
  const countMap = new Map(jobCounts.map((c) => [c.employerId, c.n]));
  return Response.json({
    employers: rows.map((r) => ({
      id: r.e.id,
      companyName: r.e.companyName,
      industry: r.e.industry,
      description: r.e.description,
      website: r.e.website,
      location: r.e.location,
      phone: r.e.phone,
      status: r.e.status,
      reviewNote: r.e.reviewNote,
      createdAt: r.e.createdAt,
      jobCount: countMap.get(r.e.id) ?? 0,
      owner: { id: r.u.id, fullName: r.u.fullName, email: r.u.email, emailVerified: !!r.u.emailVerifiedAt },
    })),
  });
});

export const POST = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  need(typeof b.id === "number", "Invalid employer id.");
  const action = oneOf(b.action, ["approve", "reject", "suspend"] as const, "Action");
  const note = optS(b.note, "Review note", 1000);
  if ((action === "reject" || action === "suspend") && !note) {
    throw new ApiError(400, "Please provide a note explaining the decision.");
  }
  const rows = await db.select().from(employers).where(eq(employers.id, b.id as number)).limit(1);
  const employer = rows[0];
  if (!employer) throw new ApiError(404, "Employer not found.");
  const status = action === "approve" ? "approved" : action === "reject" ? "rejected" : "suspended";
  await db
    .update(employers)
    .set({ status, reviewNote: note, reviewedAt: new Date(), updatedAt: new Date() })
    .where(eq(employers.id, employer.id));
  if (action === "suspend") {
    await db
      .update(jobs)
      .set({ status: "closed", updatedAt: new Date() })
      .where(eq(jobs.employerId, employer.id));
  }
  await notify(employer.userId, {
    type: "system",
    title:
      action === "approve"
        ? "Company approved 🎉"
        : action === "reject"
          ? "Company review: changes needed"
          : "Company account suspended",
    body:
      action === "approve"
        ? "Your company is verified. You can now publish job vacancies for admin review."
        : note,
    link: "/employer",
    dedupeKey: `employer-review-${employer.id}-${status}`,
  });
  await audit(admin.id, `employer.${action}`, "employer", employer.id, { note });
  return Response.json({ ok: true, status });
});