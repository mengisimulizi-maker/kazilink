import { db } from "@/db";
import {
  users,
  userProfiles,
  memberships,
  jobs,
  employers,
  jobApplications,
  savedJobs,
  notifications,
  files,
} from "@/db/schema";
import { and, desc, eq, gt, isNull, or, sql, inArray } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, s, optS, phoneV, oneOf, boolV, need } from "@/lib/validate";
import { queryPublishedJobs, excerptOf } from "@/lib/jobs";
import { audit } from "@/lib/audit";

async function ownFile(userId: number, id: unknown, kind: "cv" | "cover" | "avatar"): Promise<number | null> {
  if (id === undefined || id === null || id === "") return null;
  const fid = typeof id === "number" ? id : parseInt(String(id), 10);
  need(Number.isInteger(fid), "Invalid file selection.");
  const rows = await db
    .select({ id: files.id })
    .from(files)
    .where(and(eq(files.id, fid), eq(files.ownerId, userId), eq(files.kind, kind)))
    .limit(1);
  if (!rows[0]) throw new ApiError(400, "Selected file was not found in your uploads.");
  return rows[0].id;
}

export const GET = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const view = req.nextUrl.searchParams.get("view") ?? "overview";

  if (view === "overview") {
    const membership = (
      await db.select().from(memberships).where(eq(memberships.userId, user.id)).limit(1)
    )[0] ?? null;
    const available = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(jobs)
      .where(and(eq(jobs.status, "published"), or(isNull(jobs.deadline), gt(jobs.deadline, new Date()))));
    const savedCount = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(savedJobs)
      .where(eq(savedJobs.userId, user.id));
    const appStats = await db
      .select({ status: jobApplications.status, n: sql<number>`count(*)::int` })
      .from(jobApplications)
      .where(eq(jobApplications.seekerId, user.id))
      .groupBy(jobApplications.status);
    const unread = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(notifications)
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    const latest = await queryPublishedJobs({ perPage: 5 });
    const profile = (
      await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1)
    )[0] ?? null;
    const fields = [profile?.headline, profile?.summary, profile?.education, profile?.experience, profile?.skills];
    const filled = fields.filter((f) => !!f && f.trim().length > 0).length + (profile?.cvFileId ? 1 : 0);
    const recentNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(5);
    return Response.json({
      membership,
      stats: {
        availableJobs: available[0]?.n ?? 0,
        saved: savedCount[0]?.n ?? 0,
        applications: appStats.reduce((a, b) => a + b.n, 0),
        applicationsByStatus: Object.fromEntries(appStats.map((a) => [a.status, a.n])),
        unread: unread[0]?.n ?? 0,
        profileCompleteness: Math.round((filled / 6) * 100),
      },
      latestJobs: latest.rows.map((r) => ({
        id: r.j.id,
        slug: r.j.slug,
        title: r.j.title,
        location: r.j.location,
        employmentType: r.j.employmentType,
        salaryMin: r.j.salaryMin,
        salaryMax: r.j.salaryMax,
        currency: r.j.currency,
        companyName: r.companyName,
        publishedAt: r.j.publishedAt,
        description: user.membershipActive ? r.j.description : excerptOf(r.j.description),
        gated: !user.membershipActive,
      })),
      notifications: recentNotifications,
    });
  }

  if (view === "profile") {
    const u = (await db.select().from(users).where(eq(users.id, user.id)).limit(1))[0];
    const p = (
      await db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1)
    )[0] ?? null;
    const myFiles = await db
      .select({ id: files.id, originalName: files.originalName, kind: files.kind, createdAt: files.createdAt })
      .from(files)
      .where(eq(files.ownerId, user.id))
      .orderBy(desc(files.createdAt))
      .limit(50);
    return Response.json({
      profile: {
        fullName: u.fullName,
        email: u.email,
        phone: u.phone,
        location: u.location,
        emailVerified: !!u.emailVerifiedAt,
        headline: p?.headline ?? "",
        summary: p?.summary ?? "",
        education: p?.education ?? "",
        experience: p?.experience ?? "",
        skills: p?.skills ?? "",
        cvFileId: p?.cvFileId ?? null,
        avatarFileId: p?.avatarFileId ?? null,
        alertFrequency: p?.alertFrequency ?? "immediate",
        emailAlerts: p?.emailAlerts ?? true,
      },
      files: myFiles,
    });
  }

  if (view === "applications") {
    const rows = await db
      .select({ a: jobApplications, j: jobs, companyName: employers.companyName })
      .from(jobApplications)
      .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
      .innerJoin(employers, eq(jobs.employerId, employers.id))
      .where(eq(jobApplications.seekerId, user.id))
      .orderBy(desc(jobApplications.createdAt))
      .limit(100);
    return Response.json({
      applications: rows.map((r) => ({
        id: r.a.id,
        status: r.a.status,
        statusNote: r.a.statusNote,
        createdAt: r.a.createdAt,
        updatedAt: r.a.updatedAt,
        jobId: r.j.id,
        jobSlug: r.j.slug,
        jobTitle: r.j.title,
        jobStatus: r.j.status,
        companyName: r.companyName,
        location: r.j.location,
      })),
    });
  }

  if (view === "saved") {
    const rows = await db
      .select({ j: jobs, companyName: employers.companyName, savedAt: savedJobs.createdAt })
      .from(savedJobs)
      .innerJoin(jobs, eq(savedJobs.jobId, jobs.id))
      .innerJoin(employers, eq(jobs.employerId, employers.id))
      .where(eq(savedJobs.userId, user.id))
      .orderBy(desc(savedJobs.createdAt))
      .limit(100);
    return Response.json({
      saved: rows.map((r) => ({
        id: r.j.id,
        slug: r.j.slug,
        title: r.j.title,
        location: r.j.location,
        employmentType: r.j.employmentType,
        salaryMin: r.j.salaryMin,
        salaryMax: r.j.salaryMax,
        currency: r.j.currency,
        status: r.j.status,
        companyName: r.companyName,
        savedAt: r.savedAt,
      })),
    });
  }

  if (view === "notifications") {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);
    return Response.json({ notifications: rows });
  }

  throw new ApiError(400, "Unknown view.");
});

export const PUT = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const b = await body(req);
  const fullName = s(b.fullName, "Full name", 3, 120);
  const phone = phoneV(b.phone);
  const location = s(b.location, "Location", 2, 120);
  const headline = optS(b.headline, "Headline", 160);
  const summary = optS(b.summary, "Summary", 4000);
  const education = optS(b.education, "Education", 4000);
  const experience = optS(b.experience, "Experience", 6000);
  const skills = optS(b.skills, "Skills", 1000);
  const alertFrequency = oneOf(b.alertFrequency, ["immediate", "daily", "weekly", "off"] as const, "Alert frequency");
  const emailAlerts = boolV(b.emailAlerts);
  const cvFileId = await ownFile(user.id, b.cvFileId, "cv");
  const avatarFileId = await ownFile(user.id, b.avatarFileId, "avatar");

  await db.update(users).set({ fullName, phone, location, updatedAt: new Date() }).where(eq(users.id, user.id));
  await db
    .insert(userProfiles)
    .values({
      userId: user.id, headline, summary, education, experience, skills,
      cvFileId, avatarFileId, alertFrequency, emailAlerts, updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: userProfiles.userId,
      set: { headline, summary, education, experience, skills, cvFileId, avatarFileId, alertFrequency, emailAlerts, updatedAt: new Date() },
    });
  await audit(user.id, "seeker.profile_updated", "user", user.id);
  return Response.json({ ok: true });
});

export const POST = withErrors(async (req) => {
  const user = await guard(req, ["seeker"]);
  const b = await body(req);
  if (b.action === "read_notifications") {
    if (b.all === true) {
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    } else if (Array.isArray(b.ids) && b.ids.length > 0) {
      const ids = b.ids.filter((x): x is number => typeof x === "number");
      await db
        .update(notifications)
        .set({ readAt: new Date() })
        .where(and(eq(notifications.userId, user.id), inArray(notifications.id, ids)));
    }
    return Response.json({ ok: true });
  }
  throw new ApiError(400, "Unknown action.");
});