import { db } from "@/db";
import {
  notifications,
  users,
  userProfiles,
  memberships,
  jobs,
  employers,
  jobAlerts,
  announcements,
} from "@/db/schema";
import { and, eq, gte, desc, sql } from "drizzle-orm";
import { getSettings } from "./settings";
import { sendEmail, emailTemplate } from "./email";

type NotifyType = "job_alert" | "application" | "payment" | "announcement" | "system";

export async function notify(
  userId: number,
  opts: { type: NotifyType; title: string; body?: string; link?: string; dedupeKey?: string }
): Promise<void> {
  try {
    await db
      .insert(notifications)
      .values({
        userId,
        type: opts.type,
        title: opts.title.slice(0, 200),
        body: (opts.body ?? "").slice(0, 1000),
        link: opts.link ?? "",
        dedupeKey: opts.dedupeKey ?? null,
      })
      .onConflictDoNothing();
  } catch (e) {
    console.error("[notify] failed", e);
  }
}

async function paidSeekers() {
  return db
    .select({
      id: users.id,
      email: users.email,
      fullName: users.fullName,
      alertFrequency: userProfiles.alertFrequency,
      emailAlerts: userProfiles.emailAlerts,
    })
    .from(users)
    .innerJoin(
      memberships,
      and(eq(memberships.userId, users.id), eq(memberships.status, "active"))
    )
    .leftJoin(userProfiles, eq(userProfiles.userId, users.id))
    .where(and(eq(users.role, "seeker"), eq(users.isActive, true)));
}

function jobLine(j: { title: string; location: string; slug: string }, company: string) {
  const url = `${process.env.APP_URL ?? ""}/jobs/${j.slug}`;
  return `<li style="margin-bottom:10px"><strong>${j.title}</strong> — ${company}, ${j.location}<br/><a href="${url}" style="color:#142B4F">View this job →</a></li>`;
}

/**
 * Fan-out when an admin approves & publishes a job.
 * Immediate-preference members get an in-app alert + email now;
 * digest-preference members are picked up by the digest cron.
 * job_alerts unique rows guarantee no duplicate sends.
 */
export async function fanOutJobPublished(jobId: number): Promise<number> {
  const rows = await db
    .select({ j: jobs, companyName: employers.companyName })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .where(eq(jobs.id, jobId))
    .limit(1);
  const row = rows[0];
  if (!row || row.j.status !== "published") return 0;
  const settings = await getSettings();
  const emailOn = settings.notifications_enabled !== "false";
  const seekers = await paidSeekers();
  let sent = 0;
  for (const s of seekers) {
    const freq = s.alertFrequency ?? "immediate";
    if (freq !== "immediate") continue;
    const inserted = await db
      .insert(jobAlerts)
      .values({ jobId, userId: s.id, channel: "immediate" })
      .onConflictDoNothing()
      .returning({ id: jobAlerts.id });
    if (inserted.length === 0) continue; // already alerted — dedupe
    await notify(s.id, {
      type: "job_alert",
      title: `New verified job: ${row.j.title}`,
      body: `${row.companyName} — ${row.j.location}. Published just now.`,
      link: `/jobs/${row.j.slug}`,
      dedupeKey: `job-${jobId}`,
    });
    if (emailOn && s.emailAlerts !== false) {
      await sendEmail({
        to: s.email,
        userId: s.id,
        subject: `New job alert: ${row.j.title} at ${row.companyName}`,
        html: emailTemplate(
          "A new verified job matches your access",
          `<p>Hello ${s.fullName},</p><p>A new employer-verified opportunity was just published:</p>
           <ul>${jobLine(row.j, row.companyName)}</ul>
           <p>You are receiving immediate alerts. Change frequency anytime in your dashboard.</p>`
        ),
      });
    }
    sent++;
  }
  return sent;
}

/** Daily / weekly digest processor — invoked by the cron endpoint. */
export async function processDigests(frequency: "daily" | "weekly"): Promise<number> {
  const windowMs = frequency === "daily" ? 24 * 3600 * 1000 : 7 * 24 * 3600 * 1000;
  const since = new Date(Date.now() - windowMs);
  const settings = await getSettings();
  if (settings.notifications_enabled === "false") return 0;
  const recentJobs = await db
    .select({ j: jobs, companyName: employers.companyName })
    .from(jobs)
    .innerJoin(employers, eq(jobs.employerId, employers.id))
    .where(and(eq(jobs.status, "published"), gte(jobs.publishedAt, since)))
    .orderBy(desc(jobs.publishedAt))
    .limit(50);
  if (recentJobs.length === 0) return 0;
  const seekers = (await paidSeekers()).filter((s) => s.alertFrequency === frequency);
  const dayKey = new Date().toISOString().slice(0, 10);
  let sent = 0;
  for (const s of seekers) {
    const existing = await db
      .select({ jobId: jobAlerts.jobId })
      .from(jobAlerts)
      .where(and(eq(jobAlerts.userId, s.id), eq(jobAlerts.channel, frequency)));
    const seen = new Set(existing.map((e) => e.jobId));
    const fresh = recentJobs.filter((r) => !seen.has(r.j.id));
    if (fresh.length === 0) continue;
    await db
      .insert(jobAlerts)
      .values(fresh.map((r) => ({ jobId: r.j.id, userId: s.id, channel: frequency })))
      .onConflictDoNothing();
    await notify(s.id, {
      type: "job_alert",
      title: `${fresh.length} new job${fresh.length > 1 ? "s" : ""} in your ${frequency} digest`,
      body: fresh.slice(0, 3).map((r) => r.j.title).join(" • "),
      link: "/dashboard?tab=jobs",
      dedupeKey: `digest-${frequency}-${dayKey}-${s.id}`,
    });
    if (s.emailAlerts !== false) {
      await sendEmail({
        to: s.email,
        userId: s.id,
        subject: `Your ${frequency} job digest: ${fresh.length} new verified job${fresh.length > 1 ? "s" : ""}`,
        html: emailTemplate(
          `Your ${frequency} job digest`,
          `<p>Hello ${s.fullName}, here are the newest verified opportunities:</p>
           <ul>${fresh.map((r) => jobLine(r.j, r.companyName)).join("")}</ul>`
        ),
      });
    }
    sent++;
  }
  return sent;
}

/** Close jobs whose application deadline has passed. */
export async function closeExpiredJobs(): Promise<number> {
  const closed = await db
    .update(jobs)
    .set({ status: "closed", updatedAt: new Date() })
    .where(and(eq(jobs.status, "published"), sql`${jobs.deadline} is not null and ${jobs.deadline} < now()`))
    .returning({ id: jobs.id });
  return closed.length;
}

/** Fan-out of a platform announcement to in-app notification inboxes. */
export async function fanOutAnnouncement(announcementId: number): Promise<number> {
  const rows = await db
    .select()
    .from(announcements)
    .where(eq(announcements.id, announcementId))
    .limit(1);
  const ann = rows[0];
  if (!ann || !ann.isActive) return 0;
  const audienceRoles =
    ann.audience === "all" ? (["seeker", "employer"] as const) : ann.audience === "seekers" ? (["seeker"] as const) : (["employer"] as const);
  const targets = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.isActive, true), sql`${users.role} in ${audienceRoles}`));
  for (const t of targets) {
    await notify(t.id, {
      type: "announcement",
      title: ann.title,
      body: ann.body.slice(0, 300),
      link: "/dashboard",
      dedupeKey: `ann-${ann.id}`,
    });
  }
  return targets.length;
}