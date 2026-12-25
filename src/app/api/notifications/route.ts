import { db } from "@/db";
import { notifications } from "@/db/schema";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { guard, withErrors, ApiError } from "@/lib/auth";
import { body } from "@/lib/validate";

export const GET = withErrors(async (req) => {
  const user = await guard(req);
  const rows = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, user.id))
    .orderBy(desc(notifications.createdAt))
    .limit(30);
  const unread = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  return Response.json({ notifications: rows, unread: unread[0]?.n ?? 0 });
});

export const POST = withErrors(async (req) => {
  const user = await guard(req);
  const b = await body(req);
  if (b.all === true) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
    return Response.json({ ok: true });
  }
  if (Array.isArray(b.ids)) {
    const ids = b.ids.filter((x): x is number => typeof x === "number");
    if (ids.length === 0) throw new ApiError(400, "No notification ids provided.");
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, user.id), inArray(notifications.id, ids)));
    return Response.json({ ok: true });
  }
  throw new ApiError(400, "Provide ids or all=true.");
});