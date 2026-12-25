import { db } from "@/db";
import { jobs, employers, savedJobs, jobApplications, files, users } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, oneOf, need, optS } from "@/lib/validate";
import { notify } from "@/lib/notifications";
import { sendEmail, emailTemplate } from "@/lib/email";
import { audit } from "@/lib/audit";

async function requireOpenJob(jobId: unknown) {
  need(typeof jobId === "number" && Number.isInteger(jobId), "Invalid job.");
  const rows = await db
    .select({ j: jobs, e: employers })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .where(eq(jobs.id, jobId as number))
    .limit(1);
  const row = rows[0];
  if (!row || row.j.status !== "published") throw new ApiError(404, "This job is not open for applications.");
  if (row.j.deadline && row.j.deadline < new Date()) throw new ApiError(400, "The application deadline for this job has passed.");
  return row;
}

async function ownedFile(userId: number, id: unknown, kind: "cv" | "cover", required: boolean) {
  if (id === undefined || id === null || id === "") {
    if (required) throw new ApiError(400, "Select or upload your CV before applying.");
    return null;
  }
  need(typeof id === "number" && Number.isInteger(id), "Invalid file selection.");
  const rows = await db
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.id, id as number), eq(files.ownerId, userId), eq(files.kind, kind)))
    .limit(1);
  if (!rows[0]) throw new ApiError(400, "Selected document was not found in your uploads.");
  return rows[0].id;
}

export const POST = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const b = await body(req);
  const action = oneOf(b.action, ["save", "unsave", "apply", "withdraw"] as const, "Action");

  if (action === "save" || action === "unsave") {
    if (!user.membershipActive) throw new ApiError(403, "Unlock lifetime access to save jobs.");
    need(typeof b.jobId === "number", "Invalid job.");
    if (action === "save") {
      await requireOpenJob(b.jobId);
      await db.insert(savedJobs).values({ userId: user.id, jobId: b.jobId }).onConflictDoNothing();
      return Response.json({ ok: true, saved: true });
    }
    await db.delete(savedJobs).where(and(eq(savedJobs.userId, user.id), eq(savedJobs.jobId, b.jobId)));
    return Response.json({ ok: true, saved: false });
  }

  if (action === "apply") {
    if (!user.membershipActive) {
      throw new ApiError(403, "Unlock lifetime access before applying to jobs.");
    }
    const row = await requireOpenJob(b.jobId);
    const cvFileId = await ownedFile(user.id, b.cvFileId, "cv", true);
    const coverFileId = await ownedFile(user.id, b.coverFileId, "cover", false);
    const note = optS(b.note, "Cover note", 3000);
    const jobId = b.jobId as number;
    const existing = await db
      .select({ id: jobApplications.id })
      .from(jobApplications)
      .where(and(eq(jobApplications.jobId, jobId), eq(jobApplications.seekerId, user.id)))
      .limit(1);
    if (existing[0]) throw new ApiError(409, "You have already applied to this job.");
    const inserted = await db
      .insert(jobApplications)
      .values({ jobId, seekerId: user.id, cvFileId: cvFileId!, coverFileId, note })
      .returning();
    await notify(row.e.userId, {
      type: "application",
      title: `New application: ${row.j.title}`,
      body: `${user.fullName} applied to your vacancy. Review their CV in your dashboard.`,
      link: "/employer?tab=applications",
      dedupeKey: `app-${inserted[0].id}`,
    });
    const employerUser = (
      await db.select({ email: users.email }).from(users).where(eq(users.id, row.e.userId)).limit(1)
    )[0];
    await sendEmail({
      to: employerUser?.email ?? "",
      userId: row.e.userId,
      subject: `New applicant for ${row.j.title}`,
      html: emailTemplate(
        "New application received",
        `<p><strong>${user.fullName}</strong> applied to <strong>${row.j.title}</strong>.</p><p>Sign in to your employer dashboard to review the CV and update the application status.</p>`
      ),
    });
    await audit(user.id, "application.submitted", "application", inserted[0].id, { jobId });
    return Response.json({ ok: true, applicationId: inserted[0].id });
  }

  // withdraw
  need(typeof b.applicationId === "number", "Invalid application.");
  const rows = await db
    .select()
    .from(jobApplications)
    .where(and(eq(jobApplications.id, b.applicationId as number), eq(jobApplications.seekerId, user.id)))
    .limit(1);
  const app = rows[0];
  if (!app) throw new ApiError(404, "Application not found.");
  if (app.status !== "submitted") {
    throw new ApiError(400, "Only applications that have not been reviewed can be withdrawn.");
  }
  await db.delete(jobApplications).where(eq(jobApplications.id, app.id));
  await audit(user.id, "application.withdrawn", "application", app.id);
  return Response.json({ ok: true });
});