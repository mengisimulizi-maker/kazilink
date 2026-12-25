import { db } from "@/db";
import { jobCategories, faqs, testimonials, announcements, jobs } from "@/db/schema";
import { asc, eq, sql } from "drizzle-orm";
import { ApiError, guard, withErrors, pgCode } from "@/lib/auth";
import { body, need, oneOf, s, optS, boolV, slugify } from "@/lib/validate";
import { fanOutAnnouncement } from "@/lib/notifications";
import { audit } from "@/lib/audit";

type ContentType = "category" | "faq" | "testimonial" | "announcement";

function typeOf(v: unknown): ContentType {
  return oneOf(v, ["category", "faq", "testimonial", "announcement"] as const, "Content type");
}

export const GET = withErrors(async (req) => {
  await guard(req, ["admin"]);
  const [cats, fq, ts, ann, counts] = await Promise.all([
    db.select().from(jobCategories).orderBy(asc(jobCategories.sortOrder)),
    db.select().from(faqs).orderBy(asc(faqs.sortOrder)),
    db.select().from(testimonials).orderBy(asc(testimonials.sortOrder)),
    db.select().from(announcements).orderBy(sql`${announcements.createdAt} desc`).limit(50),
    db.select({ categoryId: jobs.categoryId, n: sql<number>`count(*)::int` }).from(jobs).groupBy(jobs.categoryId),
  ]);
  const countMap = new Map(counts.map((c) => [c.categoryId, c.n]));
  return Response.json({
    categories: cats.map((c) => ({ ...c, jobCount: countMap.get(c.id) ?? 0 })),
    faqs: fq,
    testimonials: ts,
    announcements: ann,
  });
});

export const POST = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  const type = typeOf(b.type);
  const d = (b.data ?? {}) as Record<string, unknown>;

  if (type === "category") {
    const name = s(d.name, "Category name", 2, 80);
    const row = await db
      .insert(jobCategories)
      .values({
        name,
        slug: slugify(name),
        description: optS(d.description, "Description", 300),
        icon: optS(d.icon, "Icon", 40) || "briefcase",
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
      })
      .returning();
    await audit(admin.id, "content.category_created", "category", row[0].id);
    return Response.json({ ok: true, id: row[0].id });
  }
  if (type === "faq") {
    const row = await db
      .insert(faqs)
      .values({
        question: s(d.question, "Question", 5, 300),
        answer: s(d.answer, "Answer", 5, 3000),
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
        isActive: d.isActive === undefined ? true : boolV(d.isActive),
      })
      .returning();
    await audit(admin.id, "content.faq_created", "faq", row[0].id);
    return Response.json({ ok: true, id: row[0].id });
  }
  if (type === "testimonial") {
    const row = await db
      .insert(testimonials)
      .values({
        name: s(d.name, "Name", 2, 120),
        role: optS(d.role, "Role", 120),
        company: optS(d.company, "Company", 120),
        quote: s(d.quote, "Quote", 10, 1000),
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
        isActive: d.isActive === undefined ? true : boolV(d.isActive),
      })
      .returning();
    await audit(admin.id, "content.testimonial_created", "testimonial", row[0].id);
    return Response.json({ ok: true, id: row[0].id });
  }
  const row = await db
    .insert(announcements)
    .values({
      title: s(d.title, "Title", 3, 200),
      body: s(d.body, "Body", 5, 2000),
      audience: oneOf(d.audience ?? "all", ["all", "seekers", "employers"] as const, "Audience"),
      isActive: d.isActive === undefined ? true : boolV(d.isActive),
      createdBy: admin.id,
    })
    .returning();
  const reached = await fanOutAnnouncement(row[0].id);
  await audit(admin.id, "content.announcement_published", "announcement", row[0].id, { reached });
  return Response.json({ ok: true, id: row[0].id, reached });
});

export const PATCH = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const b = await body(req);
  const type = typeOf(b.type);
  need(typeof b.id === "number", "Invalid id.");
  const id = b.id as number;
  const d = (b.data ?? {}) as Record<string, unknown>;

  if (type === "category") {
    const name = s(d.name, "Category name", 2, 80);
    await db
      .update(jobCategories)
      .set({
        name,
        slug: slugify(name),
        description: optS(d.description, "Description", 300),
        icon: optS(d.icon, "Icon", 40) || "briefcase",
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
        isActive: boolV(d.isActive),
      })
      .where(eq(jobCategories.id, id));
  } else if (type === "faq") {
    await db
      .update(faqs)
      .set({
        question: s(d.question, "Question", 5, 300),
        answer: s(d.answer, "Answer", 5, 3000),
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
        isActive: boolV(d.isActive),
      })
      .where(eq(faqs.id, id));
  } else if (type === "testimonial") {
    await db
      .update(testimonials)
      .set({
        name: s(d.name, "Name", 2, 120),
        role: optS(d.role, "Role", 120),
        company: optS(d.company, "Company", 120),
        quote: s(d.quote, "Quote", 10, 1000),
        sortOrder: typeof d.sortOrder === "number" ? d.sortOrder : 0,
        isActive: boolV(d.isActive),
      })
      .where(eq(testimonials.id, id));
  } else {
    await db
      .update(announcements)
      .set({
        title: s(d.title, "Title", 3, 200),
        body: s(d.body, "Body", 5, 2000),
        audience: oneOf(d.audience ?? "all", ["all", "seekers", "employers"] as const, "Audience"),
        isActive: boolV(d.isActive),
      })
      .where(eq(announcements.id, id));
    if (boolV(d.isActive)) await fanOutAnnouncement(id);
  }
  await audit(admin.id, `content.${type}_updated`, type, id);
  return Response.json({ ok: true });
});

export const DELETE = withErrors(async (req) => {
  const admin = await guard(req, ["admin"]);
  const sp = req.nextUrl.searchParams;
  const type = typeOf(sp.get("type"));
  const id = parseInt(sp.get("id") ?? "", 10);
  need(Number.isInteger(id), "Invalid id.");
  try {
    if (type === "category") await db.delete(jobCategories).where(eq(jobCategories.id, id));
    else if (type === "faq") await db.delete(faqs).where(eq(faqs.id, id));
    else if (type === "testimonial") await db.delete(testimonials).where(eq(testimonials.id, id));
    else await db.delete(announcements).where(eq(announcements.id, id));
  } catch (e) {
    if (pgCode(e) === "23503") {
      throw new ApiError(400, "This category has jobs attached. Deactivate it instead of deleting.");
    }
    throw e;
  }
  await audit(admin.id, `content.${type}_deleted`, type, id);
  return Response.json({ ok: true });
});