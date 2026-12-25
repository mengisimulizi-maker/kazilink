import { db } from "@/db";
import { employers, jobs, jobApplications, users, userProfiles } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, need, oneOf, optS } from "@/lib/validate";
import { notify } from "@/lib/notifications";
import { sendEmail, emailTemplate } from "@/lib/email";
import { audit } from "@/lib/audit";
import { APPLICATION_STATUS_LABELS } from "@/lib/status-labels";

export const GET = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const er = await db.select().from(employers).where(eq(employers.userId, user.id)).limit(1);
  const employer = er[0];
  if (!employer) throw new ApiError(404, "Employer profile not found.");
  const jobIdParam = req.nextUrl.searchParams.get("jobId");
  const statusParam = req.nextUrl.searchParams.get("status");
  const conds = [eq(jobs.employerId, employer.id)];
  if (jobIdParam && /^\d+$/.test(jobIdParam)) conds.push(eq(jobs.id, parseInt(jobIdParam, 10)));
  if (statusParam && statusParam in APPLICATION_STATUS_LABELS) {
    conds.push(eq(jobApplications.status, statusParam as keyof typeof APPLICATION_STATUS_LABELS as "submitted"));
  }
  const rows = await db
    .select({
      a: jobApplications,
      jobTitle: jobs.title,
      jobId: jobs.id,
      seeker: users,
      profile: userProfiles,
    })
    .from(jobApplications)
    .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
    .innerJoin(users, eq(jobApplications.seekerId, users.id))
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(and(...conds))
    .orderBy(desc(jobApplications.createdAt))
    .limit(200);
  const myJobs = await db
    .select({ id: jobs.id, title: jobs.title })
    .from(jobs)
    .where(eq(jobs.employerId, employer.id))
    .orderBy(desc(jobs.createdAt));
  return Response.json({
    jobs: myJobs,
    applications: rows.map((r) => ({
      id: r.a.id,
      jobId: r.jobId,
      jobTitle: r.jobTitle,
      status: r.a.status,
      statusNote: r.a.statusNote,
      note: r.a.note,
      cvFileId: r.a.cvFileId,
      coverFileId: r.a.coverFileId,
      createdAt: r.a.createdAt,
      updatedAt: r.a.updatedAt,
      seeker: {
        id: r.seeker.id,
        fullName: r.seeker.fullName,
        email: r.seeker.email,
        phone: r.seeker.phone,
        location: r.seeker.location,
        headline: r.profile?.headline ?? "",
        skills: r.profile?.skills ?? "",
        summary: r.profile?.summary ?? "",
      },
    })),
  });
});

export const PATCH = withErrors(async (req) => {
  const user = await guard(req, ["employer"]);
  const er = await db.select().from(employers).where(eq(employers.userId, user.id)).limit(1);
  const employer = er[0];
  if (!employer) throw new ApiError(404, "Employer profile not found.");
  const b = await body(req);
  need(typeof b.id === "number", "Invalid application id.");
  const status = oneOf(
    b.status,
    ["under_review", "shortlisted", "interview", "accepted", "rejected"] as const,
    "Status"
  );
  const statusNote = optS(b.statusNote, "Note to applicant", 1000);
  const rows = await db
    .select({ a: jobApplications, j: jobs, seeker: users })
    .from(jobApplications)
    .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
    .innerJoin(users, eq(jobApplications.seekerId, users.id))
    .where(and(eq(jobApplications.id, b.id as number), eq(jobs.employerId, employer.id)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new ApiError(404, "Application not found in your company's jobs.");
  await db
    .update(jobApplications)
    .set({ status, statusNote, updatedAt: new Date() })
    .where(eq(jobApplications.id, row.a.id));
  const label = APPLICATION_STATUS_LABELS[status] ?? status;
  await notify(row.seeker.id, {
    type: "application",
    title: `Application ${label.toLowerCase()}: ${row.j.title}`,
    body: statusNote || `${employer.companyName} updated your application to "${label}".`,
    link: "/dashboard?tab=applications",
    dedupeKey: `app-${row.a.id}-${status}`,
  });
  await sendEmail({
    to: row.seeker.email,
    userId: row.seeker.id,
    subject: `Your application for ${row.j.title} is now: ${label}`,
    html: emailTemplate(
      `Application update — ${label}`,
      `<p>Hello ${row.seeker.fullName},</p>
       <p><strong>${employer.companyName}</strong> updated your application for <strong>${row.j.title}</strong> to <strong>${label}</strong>.</p>
       ${statusNote ? `<p>Note from the employer: ${statusNote.replace(/</g, "&lt;")}</p>` : ""}
       <p>Track all your applications in your dashboard.</p>`
    ),
  });
  await audit(user.id, "application.status_changed", "application", row.a.id, { status });
  return Response.json({ ok: true, status });
});