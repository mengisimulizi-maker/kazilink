import { db } from "@/db";
import { files } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { ApiError, guard, withErrors } from "@/lib/auth";
import { oneOf } from "@/lib/validate";
import { saveUpload } from "@/lib/files";

export const POST = withErrors(async (req) => {
  const user = await guard(req);
  const form = await req.formData().catch(() => null);
  if (!form) throw new ApiError(400, "Expected a multipart form upload.");
  const kind = oneOf(form.get("kind"), ["cv", "cover", "avatar", "logo"] as const, "File type");
  if ((kind === "cv" || kind === "cover") && user.role !== "seeker" && user.role !== "admin") {
    throw new ApiError(403, "Only job seekers upload CVs and cover letters.");
  }
  if (kind === "logo" && user.role !== "employer" && user.role !== "admin") {
    throw new ApiError(403, "Only employers upload company logos.");
  }
  const file = form.get("file");
  if (!(file instanceof File)) throw new ApiError(400, "Please choose a file.");
  const row = await saveUpload(user, kind, file);
  return Response.json({
    ok: true,
    file: { id: row.id, originalName: row.originalName, kind: row.kind, size: row.size },
  });
});

export const GET = withErrors(async (req) => {
  const user = await guard(req);
  const kind = req.nextUrl.searchParams.get("kind");
  const conds = [eq(files.ownerId, user.id)];
  if (kind && ["cv", "cover", "avatar", "logo"].includes(kind)) {
    conds.push(eq(files.kind, kind as "cv" | "cover" | "avatar" | "logo"));
  }
  const rows = await db
    .select({
      id: files.id,
      originalName: files.originalName,
      kind: files.kind,
      size: files.size,
      createdAt: files.createdAt,
    })
    .from(files)
    .where(and(...conds))
    .orderBy(desc(files.createdAt))
    .limit(50);
  return Response.json({ files: rows });
});