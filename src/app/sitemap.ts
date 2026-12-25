import type { MetadataRoute } from "next";
import { db } from "@/db";
import { jobs } from "@/db/schema";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const statics: MetadataRoute.Sitemap = [
    "", "/jobs", "/about", "/contact", "/faq", "/pricing", "/privacy", "/terms", "/refunds", "/login", "/register",
  ].map((p) => ({
    url: `${base}${p}`,
    lastModified: new Date(),
    changeFrequency: "weekly",
    priority: p === "" ? 1 : p === "/jobs" ? 0.9 : 0.6,
  }));
  try {
    const rows = await db
      .select({ slug: jobs.slug, updatedAt: jobs.updatedAt })
      .from(jobs)
      .where(eq(jobs.status, "published"));
    return [
      ...statics,
      ...rows.map((r) => ({
        url: `${base}/jobs/${r.slug}`,
        lastModified: r.updatedAt,
        changeFrequency: "daily" as const,
        priority: 0.8,
      })),
    ];
  } catch {
    return statics;
  }
}