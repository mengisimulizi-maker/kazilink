import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function audit(
  actorId: number | null,
  action: string,
  targetType = "",
  targetId: string | number | null = null,
  details: unknown = null,
  ip = ""
): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorId,
      action,
      targetType,
      targetId: targetId === null ? "" : String(targetId),
      details: details ? JSON.stringify(details) : "",
      ip,
    });
  } catch (e) {
    console.error("[audit] failed to write audit log", e);
  }
}