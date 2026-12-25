import { ApiError, guard, withErrors, rateLimit, clientIp } from "@/lib/auth";
import type { NextRequest } from "next/server";
import { processDigests, closeExpiredJobs } from "@/lib/notifications";
import { audit } from "@/lib/audit";

function hasCronSecret(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("x-cron-secret");
  const auth = req.headers.get("authorization");
  const bearer = auth?.startsWith("Bearer ") ? auth.slice("Bearer ".length) : null;
  const url = new URL(req.url);
  return header === secret || bearer === secret || url.searchParams.get("secret") === secret;
}

async function authorize(req: NextRequest): Promise<number | null> {
  if (hasCronSecret(req)) return null;
  // Fallback: signed-in admin triggering "run now" from the dashboard
  // (session + CSRF + same-origin enforced by guard).
  const admin = await guard(req, ["admin"]);
  return admin.id;
}

async function run(freq: string) {
  const out: Record<string, number> = {};
  if (freq === "daily" || freq === "all") out.dailyDigests = await processDigests("daily");
  if (freq === "weekly" || freq === "all") out.weeklyDigests = await processDigests("weekly");
  out.closedExpiredJobs = await closeExpiredJobs();
  return out;
}

export const POST = withErrors(async (req) => {
  rateLimit(`cron:${clientIp(req)}`, 30, 60 * 1000);
  const actorId = await authorize(req);
  const b = (await req.json().catch(() => ({}))) as { frequency?: string };
  const freq = b.frequency ?? "all";
  if (!["daily", "weekly", "all", "housekeeping"].includes(freq)) {
    throw new ApiError(400, "frequency must be daily, weekly, all or housekeeping.");
  }
  const result = freq === "housekeeping" ? { closedExpiredJobs: await closeExpiredJobs() } : await run(freq);
  await audit(actorId, "cron.processed", "system", null, { freq, result });
  return Response.json({ ok: true, ...result });
});

/** Vercel Cron / cPanel-friendly GET entry point (requires CRON_SECRET). */
export const GET = withErrors(async (req) => {
  rateLimit(`cron:${clientIp(req)}`, 30, 60 * 1000);
  if (!hasCronSecret(req)) {
    throw new ApiError(401, "Cron secret required.");
  }
  const url = new URL(req.url);
  const freq = url.searchParams.get("frequency") ?? "all";
  if (!["daily", "weekly", "all", "housekeeping"].includes(freq)) {
    throw new ApiError(400, "Invalid frequency.");
  }
  const result = freq === "housekeeping" ? { closedExpiredJobs: await closeExpiredJobs() } : await run(freq);
  await audit(null, "cron.processed", "system", null, { freq, result });
  return Response.json({ ok: true, ...result });
});