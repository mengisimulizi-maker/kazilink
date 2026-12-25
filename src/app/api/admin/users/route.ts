import { db } from "@/db";
import { users, memberships, employers, userProfiles, payments, jobApplications } from "@/db/schema";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { body, need, oneOf, boolV } from "@/lib/validate";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notifications";

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const sp = req.nextUrl.searchParams;

  // Full user profile view: identity, profile, membership, employer,
  // payment records and application statistics.
  const idParam = sp.get("id");
  if (idParam && /^\d+$/.test(idParam)) {
    const id = parseInt(idParam, 10);
    const u = (await db.select().from(users).where(eq(users.id, id)).limit(1))[0];
    if (!u) throw new ApiError(404, "User not found.");
    const profile = (await db.select().from(userProfiles).where(eq(userProfiles.userId, id)).limit(1))[0] ?? null;
    const membership = (await db.select().from(memberships).where(eq(memberships.userId, id)).limit(1))[0] ?? null;
    const employer = (await db.select().from(employers).where(eq(employers.userId, id)).limit(1))[0] ?? null;
    const pays = await db
      .select()
      .from(payments)
      .where(eq(payments.userId, id))
      .orderBy(desc(payments.createdAt))
      .limit(20);
    const apps = await db
      .select({ status: jobApplications.status, n: sql<number>`count(*)::int` })
      .from(jobApplications)
      .where(eq(jobApplications.seekerId, id))
      .groupBy(jobApplications.status);
    return Response.json({
      user: {
        id: u.id, fullName: u.fullName, email: u.email, phone: u.phone, role: u.role,
        location: u.location, isActive: u.isActive, emailVerified: !!u.emailVerifiedAt, createdAt: u.createdAt,
      },
      profile: profile
        ? { headline: profile.headline, summary: profile.summary, education: profile.education, experience: profile.experience, skills: profile.skills, alertFrequency: profile.alertFrequency }
        : null,
      membership: membership
        ? { status: membership.status, source: membership.source, activatedAt: membership.activatedAt }
        : null,
      employer: employer
        ? { companyName: employer.companyName, industry: employer.industry, status: employer.status }
        : null,
      payments: pays.map((p) => ({
        reference: p.reference, amount: p.amount, currency: p.currency, method: p.method,
        provider: p.provider, status: p.status, createdAt: p.createdAt, verifiedAt: p.verifiedAt,
      })),
      applicationsByStatus: Object.fromEntries(apps.map((a) => [a.status, a.n])),
    });
  }

  const q = sp.get("q") ?? "";
  const role = sp.get("role") ?? "";
  const page = Math.max(1, parseInt(sp.get("page") ?? "1", 10) || 1);
  const conds = [];
  if (q) conds.push(or(ilike(users.fullName, `%${q}%`), ilike(users.email, `%${q}%`))!);
  if (["seeker", "employer", "admin"].includes(role)) {
    conds.push(eq(users.role, role as "seeker"));
  }
  const where = conds.length ? and(...conds) : undefined;
  const rows = await db
    .select({ u: users, m: memberships, e: employers })
    .from(users)
    .leftJoin(memberships, eq(memberships.userId, users.id))
    .leftJoin(employers, eq(employers.userId, users.id))
    .where(where)
    .orderBy(desc(users.createdAt))
    .limit(50)
    .offset((page - 1) * 50);
  const total = await db.select({ n: sql<number>`count(*)::int` }).from(users).where(where);
  return Response.json({
    total: total[0]?.n ?? 0,
    page,
    pages: Math.max(1, Math.ceil((total[0]?.n ?? 0) / 50)),
    users: rows.map((r) => ({
      id: r.u.id,
      fullName: r.u.fullName,
      email: r.u.email,
      phone: r.u.phone,
      role: r.u.role,
      location: r.u.location,
      isActive: r.u.isActive,
      emailVerified: !!r.u.emailVerifiedAt,
      createdAt: r.u.createdAt,
      membership: r.m ? { status: r.m.status, source: r.m.source, activatedAt: r.m.activatedAt } : null,
      employer: r.e ? { id: r.e.id, companyName: r.e.companyName, status: r.e.status } : null,
    })),
  });
});

export const POST = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  need(typeof b.id === "number", "Invalid user id.");
  const action = oneOf(b.action, ["set_active", "grant_membership", "revoke_membership"] as const, "Action");
  const rows = await db.select().from(users).where(eq(users.id, b.id as number)).limit(1);
  const target = rows[0];
  if (!target) throw new ApiError(404, "User not found.");

  if (action === "set_active") {
    if (target.id === admin.id) throw new ApiError(400, "You cannot deactivate your own account.");
    const active = boolV(b.active);
    await db.update(users).set({ isActive: active, updatedAt: new Date() }).where(eq(users.id, target.id));
    await audit(admin.id, active ? "user.activated" : "user.deactivated", "user", target.id);
    return Response.json({ ok: true, isActive: active });
  }

  if (target.role !== "seeker") throw new ApiError(400, "Memberships only apply to job seeker accounts.");

  if (action === "grant_membership") {
    await db
      .insert(memberships)
      .values({ userId: target.id, status: "active", source: "admin_grant" })
      .onConflictDoUpdate({
        target: memberships.userId,
        set: { status: "active", source: "admin_grant", activatedAt: new Date(), revokedAt: null },
      });
    await notify(target.id, {
      type: "payment",
      title: "Lifetime access granted",
      body: "An administrator activated your lifetime job access.",
      link: "/dashboard",
      dedupeKey: `grant-${Date.now()}`,
    });
    await audit(admin.id, "membership.granted", "user", target.id);
    return Response.json({ ok: true });
  }

  await db
    .update(memberships)
    .set({ status: "revoked", revokedAt: new Date() })
    .where(eq(memberships.userId, target.id));
  await notify(target.id, {
    type: "payment",
    title: "Access paused",
    body: "Your lifetime access was revoked by an administrator. Contact support for details.",
    link: "/dashboard",
    dedupeKey: `revoke-${Date.now()}`,
  });
  await audit(admin.id, "membership.revoked", "user", target.id);
  return Response.json({ ok: true });
});