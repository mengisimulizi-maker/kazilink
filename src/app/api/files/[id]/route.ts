import { db } from "@/db";
import { files } from "@/db/schema";
import { eq } from "drizzle-orm";
import { ApiError, getSessionUser, withErrors } from "@/lib/auth";
import { canReadFile, serveFile } from "@/lib/files";

export const GET = withErrors(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const fileId = parseInt(id, 10);
  if (!Number.isInteger(fileId)) throw new ApiError(404, "File not found.");
  const rows = await db.select().from(files).where(eq(files.id, fileId)).limit(1);
  const file = rows[0];
  if (!file) throw new ApiError(404, "File not found.");
  const user = await getSessionUser();
  if (!(await canReadFile(user, file))) {
    throw new ApiError(403, "You do not have permission to access this file.");
  }
  return serveFile(file);
});