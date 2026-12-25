import { db } from "@/db";
import {
  users,
  memberships,
  employers,
  jobs,
  jobApplications,
  payments,
  auditLogs,
  emailLogs,
} from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const view = req.nextUrl.searchParams.get("view") ?? "overview";

  if (view === "overview") {
    const [userCount, seekerCount, paidCount, employerCount, pendingEmployers, publishedJobs, pendingJobs, appCount, revenue] =
      await Promise.all([
        db.select({ n: sql<number>`count(*)::int` }).from(users),
        db.select({ n: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "seeker")),
        db.select({ n: sql<number>`count(*)::int` }).from(memberships).where(eq(memberships.status, "active")),
        db.select({ n: sql<number>`count(*)::int` }).from(employers),
        db.select({ n: sql<number>`count(*)::int` }).from(employers).where(eq(employers.status, "pending")),
        db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(eq(jobs.status, "published")),
        db.select({ n: sql<number>`count(*)::int` }).from(jobs).where(eq(jobs.status, "pending")),
        db.select({ n: sql<number>`count(*)::int` }).from(jobApplications),
        db
          .select({ n: sql<number>`coalesce(sum(${payments.amount}),0)::int` })
          .from(payments)
          .where(eq(payments.status, "success")),
      ]);
    const appsByStatus = await db
      .select({ status: jobApplications.status, n: sql<number>`count(*)::int` })
      .from(jobApplications)
      .groupBy(jobApplications.status);
    const recentAudit = await db
      .select({ a: auditLogs, actorName: users.fullName })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(10);
    const recentPayments = await db
      .select({ p: payments, email: users.email, name: users.fullName })
      .from(payments)
      .innerJoin(users, eq(payments.userId, users.id))
      .orderBy(desc(payments.createdAt))
      .limit(8);
    return Response.json({
      stats: {
        totalUsers: userCount[0]?.n ?? 0,
        seekers: seekerCount[0]?.n ?? 0,
        paidUsers: paidCount[0]?.n ?? 0,
        unpaidUsers: (seekerCount[0]?.n ?? 0) - (paidCount[0]?.n ?? 0),
        employers: employerCount[0]?.n ?? 0,
        pendingEmployers: pendingEmployers[0]?.n ?? 0,
        publishedJobs: publishedJobs[0]?.n ?? 0,
        pendingJobs: pendingJobs[0]?.n ?? 0,
        applications: appCount[0]?.n ?? 0,
        revenue: revenue[0]?.n ?? 0,
      },
      applicationsByStatus: Object.fromEntries(appsByStatus.map((a) => [a.status, a.n])),
      recentAudit: recentAudit.map((r) => ({ ...r.a, actorName: r.actorName })),
      recentPayments: recentPayments.map((r) => ({
        id: r.p.id,
        reference: r.p.reference,
        amount: r.p.amount,
        status: r.p.status,
        method: r.p.method,
        provider: r.p.provider,
        email: r.email,
        name: r.name,
        createdAt: r.p.createdAt,
      })),
    });
  }

  if (view === "audit") {
    const rows = await db
      .select({ a: auditLogs, actorName: users.fullName })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.actorId, users.id))
      .orderBy(desc(auditLogs.createdAt))
      .limit(150);
    return Response.json({ audit: rows.map((r) => ({ ...r.a, actorName: r.actorName })) });
  }

  if (view === "emails") {
    const rows = await db
      .select({
        id: emailLogs.id,
        toEmail: emailLogs.toEmail,
        subject: emailLogs.subject,
        status: emailLogs.status,
        provider: emailLogs.provider,
        error: emailLogs.error,
        createdAt: emailLogs.createdAt,
      })
      .from(emailLogs)
      .orderBy(desc(emailLogs.createdAt))
      .limit(60);
    return Response.json({ emails: rows });
  }

  if (view === "export") {
    const type = req.nextUrl.searchParams.get("type") ?? "payments";
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    let csv = "";
    if (type === "payments") {
      const rows = await db
        .select({ p: payments, email: users.email, name: users.fullName })
        .from(payments)
        .innerJoin(users, eq(payments.userId, users.id))
        .orderBy(desc(payments.createdAt));
      csv = "reference,user,email,amount,currency,method,provider,status,created_at,verified_at\n";
      csv += rows
        .map((r) =>
          [r.p.reference, r.name, r.email, r.p.amount, r.p.currency, r.p.method, r.p.provider, r.p.status, r.p.createdAt.toISOString(), r.p.verifiedAt?.toISOString() ?? ""].map(esc).join(",")
        )
        .join("\n");
    } else if (type === "users") {
      const rows = await db.select().from(users).orderBy(desc(users.createdAt));
      csv = "id,name,email,phone,role,location,active,email_verified,created_at\n";
      csv += rows
        .map((u) =>
          [u.id, u.fullName, u.email, u.phone, u.role, u.location, u.isActive, !!u.emailVerifiedAt, u.createdAt.toISOString()].map(esc).join(",")
        )
        .join("\n");
    } else {
      throw new ApiError(400, "Unknown export type.");
    }
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="kazilink-${type}-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  throw new ApiError(400, "Unknown view.");
});