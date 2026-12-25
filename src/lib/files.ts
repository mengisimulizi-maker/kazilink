import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import { files, jobApplications, jobs } from "@/db/schema";
import { and, eq, or } from "drizzle-orm";
import { ApiError, randomToken, type SessionUser } from "./auth";

const DIR = path.join(process.cwd(), "storage", "uploads");

type Kind = "cv" | "cover" | "avatar" | "logo";

const RULES: Record<Kind, { mimes: string[]; max: number; ext: Record<string, string> }> = {
  cv: { mimes: ["application/pdf"], max: 5 * 1024 * 1024, ext: { "application/pdf": ".pdf" } },
  cover: { mimes: ["application/pdf"], max: 5 * 1024 * 1024, ext: { "application/pdf": ".pdf" } },
  avatar: {
    mimes: ["image/png", "image/jpeg", "image/webp"],
    max: 2 * 1024 * 1024,
    ext: { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" },
  },
  logo: {
    mimes: ["image/png", "image/jpeg", "image/webp"],
    max: 2 * 1024 * 1024,
    ext: { "image/png": ".png", "image/jpeg": ".jpg", "image/webp": ".webp" },
  },
};

function magicBytesOk(buf: Buffer, mime: string): boolean {
  if (mime === "application/pdf") return buf.subarray(0, 5).toString("ascii") === "%PDF-";
  if (mime === "image/png")
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  if (mime === "image/jpeg") return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mime === "image/webp")
    return buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP";
  return false;
}

export async function saveUpload(user: SessionUser, kind: Kind, file: File) {
  const rule = RULES[kind];
  if (!rule) throw new ApiError(400, "Unsupported upload type.");
  if (!file || typeof file.arrayBuffer !== "function" || file.size === 0) {
    throw new ApiError(400, "Please choose a file to upload.");
  }
  if (file.size > rule.max) {
    throw new ApiError(400, `File too large. Maximum ${Math.round(rule.max / (1024 * 1024))}MB allowed.`);
  }
  if (!rule.mimes.includes(file.type)) {
    throw new ApiError(
      400,
      kind === "cv" || kind === "cover"
        ? "Only PDF documents are accepted for CVs and cover letters."
        : "Only PNG, JPEG or WebP images are accepted."
    );
  }
  const buf = Buffer.from(await file.arrayBuffer());
  if (!magicBytesOk(buf, file.type)) {
    throw new ApiError(400, "File content does not match its declared type. Upload rejected.");
  }
  const key = randomToken(24) + rule.ext[file.type];
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, key), buf);
  const rows = await db
    .insert(files)
    .values({
      storageKey: key,
      originalName: (file.name || "upload").slice(0, 200),
      mimeType: file.type,
      size: file.size,
      kind,
      ownerId: user.id,
    })
    .returning();
  return rows[0];
}

export type FileRow = typeof files.$inferSelect;

export async function canReadFile(user: SessionUser | null, file: FileRow): Promise<boolean> {
  if (file.kind === "logo" || file.kind === "avatar") return true;
  if (!user || !user.isActive) return false;
  if (user.role === "admin" || file.ownerId === user.id) return true;
  if (user.role === "employer" && user.employer) {
    const rows = await db
      .select({ id: jobApplications.id })
      .from(jobApplications)
      .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
      .where(
        and(
          eq(jobs.employerId, user.employer.id),
          or(eq(jobApplications.cvFileId, file.id), eq(jobApplications.coverFileId, file.id))
        )
      )
      .limit(1);
    return rows.length > 0;
  }
  return false;
}

export async function serveFile(file: FileRow): Promise<Response> {
  const buf = await readFile(path.join(DIR, file.storageKey));
  const inline = file.kind === "avatar" || file.kind === "logo";
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${file.originalName.replace(/[^\w.\- ]/g, "_")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}